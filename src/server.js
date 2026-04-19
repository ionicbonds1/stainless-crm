require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");
const createCustomerRouter = require("./routes/customer");
const createOrderRouter = require("./routes/order");
const createDashboardRouter = require("./routes/dashboard");
const createProductRouter = require("./routes/product");

const app = express();
const prisma = new PrismaClient();

// 跨域与 JSON 请求体解析
app.use(cors());
app.use(express.json());

// 健康检查：验证数据库连通性
app.get("/api/health", async (req, res) => {
  try {
    await prisma.customer.count();
    res.json({ status: "ok", message: "数据库连接正常" });
  } catch (err) {
    res.status(500).json({
      status: "error",
      message: err.message || "数据库连接失败",
    });
  }
});

// 客户管理模块：挂载到 /api/customers
app.use("/api/customers", createCustomerRouter(prisma));

// 订单管理模块：挂载到 /api/orders（含库存扣减事务）
app.use("/api/orders", createOrderRouter(prisma));

// 数据看板：挂载到 /api/dashboard
app.use("/api/dashboard", createDashboardRouter(prisma));

// 产品列表：挂载到 /api/products（下单选品）
app.use("/api/products", createProductRouter(prisma));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`服务已启动：http://localhost:${PORT}`);
});
