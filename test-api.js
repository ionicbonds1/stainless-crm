// test-api.js

(async () => {
  const url = 'http://localhost:3000/api/customers';

  // 1. 创建客户
  const createRes = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: '测试不锈钢厂',
      contact: '张三',
      phone: '13800000000',
      level: 'A'
    })
  });

  const response = await fetch('http://localhost:3000/api/customers');

  // 不要直接 .json()，先判断一下服务器状态
  if (!response.ok) {
      const text = await response.text(); // 获取纯文本
      console.log('服务器报错了，返回内容是：', text);
      return;
  }

  const data = await response.json();
  console.log('成功获取数据：', data);

  // 2. 获取客户列表
  const getRes = await fetch(url, { method: 'GET' });
  const listData = await getRes.json();
  console.log('客户列表:', listData);

})();