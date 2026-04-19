async function testOrder() {
  const response = await fetch('http://localhost:3000/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId: 1,
      totalAmount: 5000,
      items: [
        { sku: "SUS304-PIPE-01", quantity: 5 }
      ]
    })
  });

  const data = await response.json();
  console.log('Server response:', data);
}

testOrder().catch(console.error);