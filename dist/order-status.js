const orderId = new URLSearchParams(location.search).get('orderId');
const token = location.hash.slice(1);
const statusMessage = document.getElementById('tracking-status');
const steps = document.getElementById('tracking-steps');
const refresh = document.getElementById('tracking-refresh');
const stages = [
  ['pending', 'Order confirmed'],
  ['packed', 'Packed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered']
];

async function loadTracking() {
  refresh.disabled = true;
  steps.hidden = true;
  statusMessage.textContent = 'Loading order status…';
  try {
    if (!orderId || !/^[a-f0-9]{64}$/.test(token)) {
      statusMessage.textContent = 'Open the complete tracking link from your confirmation page or email.';
      return;
    }
    const response = await fetch('/api/order-tracking?orderId=' + encodeURIComponent(orderId), {
      headers: { 'X-Order-Tracking': token },
      signal: AbortSignal.timeout(8_000)
    });
    if (response.status === 404) {
      statusMessage.textContent = 'This order tracking link is unavailable.';
      return;
    }
    if (!response.ok) throw new Error('Unable to load tracking');
    const order = await response.json();
    const current = stages.findIndex(([key]) => key === order.fulfillmentStatus);
    if (order.paymentStatus === 'refunded' || order.fulfillmentStatus === 'cancelled') {
      statusMessage.textContent = 'Order #' + order.orderId + ' · ' +
        (order.paymentStatus === 'refunded' ? 'Refunded' : 'Cancelled');
    } else {
      statusMessage.textContent = 'Order #' + order.orderId + ' · ' + (stages[current]?.[1] || 'Processing');
      steps.replaceChildren(...stages.map(([, label], index) => {
        const item = document.createElement('li');
        item.textContent = index < current ? label + ' ✓' : label;
        if (index === current) item.setAttribute('aria-current', 'step');
        return item;
      }));
      steps.hidden = false;
    }
    refresh.hidden = false;
  } catch {
    statusMessage.textContent = 'Unable to load order status. Please try again.';
    refresh.hidden = false;
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener('click', loadTracking);
loadTracking();
