const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // 插入测试产品
  const p1 = await prisma.product.create({
    data: {
      sku: "SUS304-PIPE-01",
      name: "304不锈钢管",
      material: "304",
      stock: 100,
      alertStock: 10
    }
  });
  console.log("入库成功:", p1);
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });