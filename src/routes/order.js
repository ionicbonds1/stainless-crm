const express = require("express");
const { Prisma } = require("@prisma/client");

/**
 * 带 HTTP 状态的业务异常，便于在路由层统一返回合适的状态码
 */
class HttpError extends Error {
  /**
   * @param {number} status HTTP 状态码
   * @param {string} message 错误说明
   */
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

/**
 * 订单管理 REST 路由
 * 核心：创建订单时使用 prisma.$transaction 保证「校验库存 → 扣减库存 → 写订单」的原子性
 * @param {import("@prisma/client").PrismaClient} prisma
 */
function createOrderRouter(prisma) {
  const router = express.Router();

  /**
   * POST /
   * 创建订单
   * 请求体：
   * - customerId: 客户 ID（必填）
   * - items: [{ sku, quantity }, ...]（必填，quantity 为正整数）
   * - totalAmount: 订单总金额（必填；当前 Product 无单价字段，由前端汇总后传入）
   * 事务内逻辑：
   * 1. 校验客户存在
   * 2. 按 SKU 查找产品；缺 SKU 直接失败
   * 3. 使用「条件更新」原子扣减库存（stock >= quantity），避免并发下超卖
   * 4. 写入订单主表 + 明细，状态固定为「待确认」
   */
  router.post("/", async (req, res) => {
    const { customerId, items, totalAmount } = req.body;

    // ---------- 入参校验（事务外先做，减少无效 DB 连接） ----------
    if (customerId === undefined || customerId === null) {
      return res.status(400).json({ message: "customerId 为必填项" });
    }
    const cid = Number(customerId);
    if (!Number.isInteger(cid) || cid < 1) {
      return res.status(400).json({ message: "customerId 必须为正整数" });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "items 必须为非空数组" });
    }

    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      if (!row || typeof row.sku !== "string" || !row.sku.trim()) {
        return res.status(400).json({ message: `items[${i}] 缺少有效的 sku` });
      }
      const qty = Number(row.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        return res
          .status(400)
          .json({ message: `items[${i}] 的 quantity 必须为正整数` });
      }
    }

    if (totalAmount === undefined || totalAmount === null) {
      return res.status(400).json({ message: "totalAmount 为必填项" });
    }
    const amountNum = Number(totalAmount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      return res.status(400).json({ message: "totalAmount 必须为有效非负数" });
    }

    try {
      // 使用 Prisma Decimal 落库，避免浮点精度问题
      const totalDecimal = new Prisma.Decimal(String(totalAmount));

      /**
       * prisma.$transaction：
       * 任一步失败会整体回滚，已扣减的库存也会恢复，保证数据一致
       */
      const order = await prisma.$transaction(async (tx) => {
        // a. 客户必须存在
        const customer = await tx.customer.findUnique({ where: { id: cid } });
        if (!customer) {
          throw new HttpError(404, "客户不存在");
        }

        // 归一化 SKU 列表（去首尾空格），后续用「原始行」里的 quantity
        const normalizedLines = items.map((row) => ({
          sku: String(row.sku).trim(),
          quantity: Number(row.quantity),
        }));

        const uniqueSkus = [...new Set(normalizedLines.map((l) => l.sku))];

        // 一次性查出涉及的产品，减少往返
        const products = await tx.product.findMany({
          where: { sku: { in: uniqueSkus } },
        });

        if (products.length !== uniqueSkus.length) {
          const found = new Set(products.map((p) => p.sku));
          const missing = uniqueSkus.filter((s) => !found.has(s));
          throw new HttpError(
            400,
            `以下 SKU 在系统中不存在: ${missing.join(", ")}`
          );
        }

        /** @type {Record<string, import("@prisma/client").Product>} */
        const skuToProduct = Object.fromEntries(
          products.map((p) => [p.sku, p])
        );

        // b. 逐行扣减库存：where 中带 stock >= quantity，保证原子、可检测「不足」
        for (let i = 0; i < normalizedLines.length; i += 1) {
          const { sku, quantity } = normalizedLines[i];
          const product = skuToProduct[sku];

          const updated = await tx.product.updateMany({
            where: {
              id: product.id,
              stock: { gte: quantity },
            },
            data: {
              stock: { decrement: quantity },
            },
          });

          if (updated.count === 0) {
            // 库存不足：抛错终止事务，前面已成功的扣减会一并回滚
            throw new HttpError(
              400,
              `产品 SKU「${sku}」库存不足，需要 ${quantity}，当前库存不足以扣减`
            );
          }
        }

        // c. 总金额由前端传入 totalDecimal（此处不再从 Product 汇总单价）
        // d. 创建订单 + 明细，状态使用默认值「待确认」（schema 中 @default）
        const created = await tx.order.create({
          data: {
            customerId: cid,
            totalAmount: totalDecimal,
            status: "待确认",
            items: {
              create: normalizedLines.map((line) => ({
                productId: skuToProduct[line.sku].id,
                sku: line.sku,
                quantity: line.quantity,
              })),
            },
          },
          include: {
            customer: true,
            items: { include: { product: true } },
          },
        });

        return created;
      });

      return res.status(201).json(order);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ message: err.message });
      }
      console.error("创建订单失败:", err);
      return res.status(500).json({
        message: err.message || "创建订单失败，请稍后重试",
      });
    }
  });

  /**
   * GET /
   * 订单列表（按创建时间倒序），并 include 关联客户信息
   * 可选查询：page、pageSize（与客户模块风格一致）
   */
  router.get("/", async (req, res) => {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const pageSizeRaw = parseInt(String(req.query.pageSize), 10) || 10;
    const pageSize = Math.min(100, Math.max(1, pageSizeRaw));

    try {
      const [data, total] = await Promise.all([
        prisma.order.findMany({
          orderBy: { id: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          // 按需求：关联查询客户信息
          include: {
            customer: true,
          },
        }),
        prisma.order.count(),
      ]);

      return res.json({
        data,
        total,
        page,
        pageSize,
      });
    } catch (err) {
      console.error("查询订单列表失败:", err);
      return res.status(500).json({
        message: err.message || "查询订单列表失败",
      });
    }
  });

  return router;
}

module.exports = createOrderRouter;
