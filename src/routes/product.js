const express = require("express");

/**
 * 产品查询路由（下单选品）
 * @param {import("@prisma/client").PrismaClient} prisma
 */
function createProductRouter(prisma) {
  const router = express.Router();

  /**
   * GET /
   * 返回全部产品列表
   */
  router.get("/", async (req, res) => {
    try {
      const products = await prisma.product.findMany({
        orderBy: { id: "asc" },
      });
      res.json(products);
    } catch (err) {
      res.status(500).json({
        message: err.message || "获取产品列表失败",
      });
    }
  });

  return router;
}

module.exports = createProductRouter;
