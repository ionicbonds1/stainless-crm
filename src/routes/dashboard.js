const express = require("express");

/**
 * 数据看板聚合接口
 * @param {import("@prisma/client").PrismaClient} prisma
 */
function createDashboardRouter(prisma) {
  const router = express.Router();

  /**
   * GET /
   * 返回看板聚合：客户数、订单状态分布、低库存产品、订单总金额
   */
  router.get("/", async (req, res) => {
    try {
      const [totalCustomers, statusGroups, products, revenueAgg] =
        await Promise.all([
          prisma.customer.count(),
          prisma.order.groupBy({
            by: ["status"],
            _count: { id: true },
          }),
          prisma.product.findMany({
            orderBy: { id: "asc" },
          }),
          prisma.order.aggregate({
            _sum: { totalAmount: true },
          }),
        ]);

      const orderStatusCount = {};
      for (const row of statusGroups) {
        orderStatusCount[row.status] = row._count.id;
      }

      const lowStockProducts = products.filter(
        (p) => p.stock <= p.alertStock
      );

      const sumVal = revenueAgg._sum.totalAmount;
      let totalRevenue = 0;
      if (sumVal != null) {
        if (typeof sumVal === "string") {
          totalRevenue = Number(sumVal);
        } else if (typeof sumVal === "number") {
          totalRevenue = sumVal;
        } else if (typeof sumVal === "object" && sumVal !== null) {
          // Prisma.Decimal 等：优先 toString 再转 Number，避免精度实现差异
          totalRevenue = Number(String(sumVal));
        }
      }
      if (Number.isNaN(totalRevenue)) {
        totalRevenue = 0;
      }

      res.json({
        totalCustomers,
        orderStatusCount,
        lowStockProducts,
        totalRevenue,
      });
    } catch (err) {
      res.status(500).json({
        message: err.message || "获取看板数据失败",
      });
    }
  });

  return router;
}

module.exports = createDashboardRouter;
