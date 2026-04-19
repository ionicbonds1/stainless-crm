const express = require("express");

/**
 * 客户管理 REST 路由
 * @param {import("@prisma/client").PrismaClient} prisma
 */
function createCustomerRouter(prisma) {
  const router = express.Router();

  /**
   * POST /
   * 创建新客户
   * 请求体：name（必填）、contact、phone、level（可选，未传时由数据库默认 C）
   */
  router.post("/", async (req, res) => {
    const { name, contact, phone, level } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "企业名称 name 为必填项" });
    }

    try {
      const customer = await prisma.customer.create({
        data: {
          name: name.trim(),
          contact: contact ?? undefined,
          phone: phone ?? undefined,
          level: level ?? undefined,
        },
      });
      res.status(201).json(customer);
    } catch (err) {
      res.status(500).json({
        message: err.message || "创建客户失败",
      });
    }
  });

  /**
   * GET /
   * 分页获取客户列表，支持按企业名称 name 模糊搜索
   * 查询参数：page（页码，默认 1）、pageSize（每页条数，默认 10）、name（可选，模糊匹配）
   */
  router.get("/", async (req, res) => {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const pageSizeRaw = parseInt(String(req.query.pageSize), 10) || 10;
    const pageSize = Math.min(100, Math.max(1, pageSizeRaw));
    const nameQuery =
      typeof req.query.name === "string" ? req.query.name.trim() : "";

    const where =
      nameQuery.length > 0
        ? {
            name: {
              contains: nameQuery,
              mode: "insensitive",
            },
          }
        : {};

    try {
      const [items, total] = await Promise.all([
        prisma.customer.findMany({
          where,
          orderBy: { id: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.customer.count({ where }),
      ]);

      res.json({
        data: items,
        total,
        page,
        pageSize,
      });
    } catch (err) {
      res.status(500).json({
        message: err.message || "查询客户列表失败",
      });
    }
  });

  /**
   * PUT /:id
   * 更新指定 ID 的客户（部分字段更新）
   */
  router.put("/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ message: "无效的客户 ID" });
    }

    const { name, contact, phone, level } = req.body;
    const data = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "name 不能为空字符串" });
      }
      data.name = name.trim();
    }
    if (contact !== undefined) data.contact = contact;
    if (phone !== undefined) data.phone = phone;
    if (level !== undefined) data.level = level;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "请至少提供一个要更新的字段" });
    }

    try {
      const customer = await prisma.customer.update({
        where: { id },
        data,
      });
      res.json(customer);
    } catch (err) {
      if (err.code === "P2025") {
        return res.status(404).json({ message: "客户不存在" });
      }
      res.status(500).json({
        message: err.message || "更新客户失败",
      });
    }
  });

  /**
   * DELETE /:id
   * 删除指定 ID 的客户
   */
  router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ message: "无效的客户 ID" });
    }

    try {
      await prisma.customer.delete({ where: { id } });
      res.status(204).send();
    } catch (err) {
      if (err.code === "P2025") {
        return res.status(404).json({ message: "客户不存在" });
      }
      res.status(500).json({
        message: err.message || "删除客户失败",
      });
    }
  });

  return router;
}

module.exports = createCustomerRouter;
