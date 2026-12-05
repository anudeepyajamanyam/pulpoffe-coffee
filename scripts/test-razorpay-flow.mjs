import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3000';
const KEY_SECRET = 'y980mYcV4XpPH1mBG8wRkuj0';
const WEBHOOK_SECRET = 'pulpoffe_webhook_dev_secret_change_in_prod';

function hmacHex(secret, msg) {
  return crypto.createHmac('sha256', secret).update(msg).digest('hex');
}

async function run() {
  const idemKey = 'test_idem_' + Date.now();
  const orderPayload = {
    customer: { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', phone: '9876543210' },
    shippingAddress: '15/A, Sreenivasa Nilaya, Bangalore, Karnataka - 560047',
    pincode: '560047',
    city: 'Bangalore',
    state: 'Karnataka',
    items: [{ id: 'gold-caramel__100g', qty: 2 }],
    idempotencyKey: idemKey
  };

  console.log('1. Testing POST /api/orders/create (live Razorpay Test API)...');
  const res1 = await fetch(`${BASE}/api/orders/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
    body: JSON.stringify(orderPayload)
  });
  const data1 = await res1.json();
  assert.equal(res1.status, 201, `Expected 201, got ${res1.status}: ${JSON.stringify(data1)}`);
  assert.ok(data1.orderId.startsWith('PLF-'), 'orderId should start with PLF-');
  assert.ok(data1.rzpOrderId.startsWith('order_'), `Expected real Razorpay order_ ID, got ${data1.rzpOrderId}`);
  assert.equal(data1.key, 'rzp_test_U5fwsZZpgnGohB');
  assert.equal(data1.amount, 62600, 'Expected 2*283 + 60 shipping = 626 INR (62600 paise)');
  console.log('   PASS: Created real Razorpay order:', data1.orderId, '->', data1.rzpOrderId, 'Amount:', data1.amount);

  console.log('2. Testing Idempotency on /api/orders/create...');
  const res2 = await fetch(`${BASE}/api/orders/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
    body: JSON.stringify(orderPayload)
  });
  const data2 = await res2.json();
  assert.equal(res2.status, 200);
  assert.equal(data2.idempotent, true);
  assert.equal(data2.orderId, data1.orderId);
  assert.equal(data2.rzpOrderId, data1.rzpOrderId);
  console.log('   PASS: Duplicate create returned exact same order:', data2.orderId);

  console.log('3. Testing /api/orders/verify rejects invalid signature...');
  const badVerify = await fetch(`${BASE}/api/orders/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: data1.orderId,
      razorpay_order_id: data1.rzpOrderId,
      razorpay_payment_id: 'pay_fake123',
      razorpay_signature: 'deadbeef'
    })
  });
  assert.equal(badVerify.status, 400);
  console.log('   PASS: Invalid signature rejected with 400.');

  console.log('4. Testing /api/orders/verify accepts valid HMAC-SHA256 signature & is idempotent...');
  const fakePayId = 'pay_test_' + Date.now().toString(36);
  const validSig = hmacHex(KEY_SECRET, `${data1.rzpOrderId}|${fakePayId}`);
  const goodVerify1 = await fetch(`${BASE}/api/orders/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: data1.orderId,
      razorpay_order_id: data1.rzpOrderId,
      razorpay_payment_id: fakePayId,
      razorpay_signature: validSig
    })
  });
  const vData1 = await goodVerify1.json();
  assert.equal(goodVerify1.status, 200);
  assert.equal(vData1.verified, true);
  assert.equal(vData1.order.status, 'paid');

  const goodVerify2 = await fetch(`${BASE}/api/orders/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: data1.orderId,
      razorpay_order_id: data1.rzpOrderId,
      razorpay_payment_id: fakePayId,
      razorpay_signature: validSig
    })
  });
  const vData2 = await goodVerify2.json();
  assert.equal(goodVerify2.status, 200);
  assert.equal(vData2.alreadyProcessed, true);
  console.log('   PASS: Callback verified & idempotent retry confirmed.');

  console.log('5. Testing /api/webhooks/razorpay signature check & event deduplication...');
  const evtId = 'evt_' + Date.now();
  const webhookBody = JSON.stringify({
    entity: 'event',
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: fakePayId,
          order_id: data1.rzpOrderId,
          method: 'upi',
          status: 'captured'
        }
      }
    }
  });
  const badWh = await fetch(`${BASE}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': 'wrong', 'X-Razorpay-Event-Id': evtId },
    body: webhookBody
  });
  assert.equal(badWh.status, 400);

  const whSig = hmacHex(WEBHOOK_SECRET, webhookBody);
  const wh1 = await fetch(`${BASE}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': whSig, 'X-Razorpay-Event-Id': evtId },
    body: webhookBody
  });
  const wh1Data = await wh1.json();
  assert.equal(wh1.status, 200);
  assert.equal(wh1Data.received, true);

  const wh2 = await fetch(`${BASE}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': whSig, 'X-Razorpay-Event-Id': evtId },
    body: webhookBody
  });
  const wh2Data = await wh2.json();
  assert.equal(wh2.status, 200);
  assert.equal(wh2Data.duplicate, true);
  console.log('   PASS: Webhook verified, processed, and duplicate event_id deduplicated.');

  console.log('6. Testing GET /api/orders/:orderId...');
  const getOrder = await fetch(`${BASE}/api/orders/${encodeURIComponent(data1.orderId)}`);
  const getOrderData = await getOrder.json();
  assert.equal(getOrder.status, 200);
  assert.equal(getOrderData.order.orderId, data1.orderId);
  assert.equal(getOrderData.order.status, 'paid');
  console.log('   PASS: Order persisted and retrievable from SQLite.');

  console.log('\nALL RAZORPAY E2E & IDEMPOTENCY TESTS PASSED!');
}

run().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
