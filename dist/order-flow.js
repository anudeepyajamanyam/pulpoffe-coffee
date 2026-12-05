window.orderFlow = (() => {
  function headers(orderId) {
    const result = { 'Content-Type': 'application/json' };
    const access = sessionStorage.getItem('pulpoffe_order_access:' + orderId);
    if (access) result['X-Order-Access'] = access;
    return result;
  }

  function page(name, orderId) {
    return name + '.html?orderId=' + encodeURIComponent(orderId);
  }

  function remember(orderId, token) {
    sessionStorage.setItem('pulpoffe_order_access:' + orderId, token);
  }

  async function get(orderId) {
    const response = await fetch('/api/orders/' + encodeURIComponent(orderId), {
      headers: headers(orderId),
      signal: AbortSignal.timeout(8_000)
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Unable to load order');
    return response.json();
  }

  function clearBasket(orderId) {
    if (sessionStorage.getItem('pulpoffe_checkout_pending') !== orderId) return;
    localStorage.removeItem('pulpoffe-basket-v1');
    localStorage.removeItem('pulpoffe_basket_v1');
    sessionStorage.removeItem('pulpoffe_checkout_pending');
    sessionStorage.removeItem('pulpoffe_checkout_idem_key');
  }

  async function verifyPayment(orderId) {
    const key = 'pulpoffe_payment_check:' + orderId;
    const body = sessionStorage.getItem(key);
    if (!body) return;
    try {
      const response = await fetch('/api/orders/verify', {
        method: 'POST',
        headers: headers(orderId),
        signal: AbortSignal.timeout(12_000),
        body
      });
      if (response.ok && (await response.json()).verified) {
        sessionStorage.removeItem(key);
        clearBasket(orderId);
      }
    } catch {
      // The confirmation page checks the persisted order, which the webhook can update.
    }
  }

  async function finishPayment(orderId, razorpayOrderId, payment) {
    sessionStorage.setItem('pulpoffe_checkout_pending', orderId);
    sessionStorage.setItem('pulpoffe_payment_check:' + orderId, JSON.stringify({
      orderId,
      razorpay_order_id: payment.razorpay_order_id || razorpayOrderId,
      razorpay_payment_id: payment.razorpay_payment_id,
      razorpay_signature: payment.razorpay_signature || ''
    }));
    await verifyPayment(orderId);
    location.replace(page('order-confirmation', orderId));
  }

  function setupTracking(orderId, token) {
    const url = new URL(page('order-status', orderId), location.href);
    url.hash = token;
    const input = document.getElementById('tracking-link');
    const feedback = document.getElementById('tracking-feedback');
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        feedback.textContent = 'Tracking link copied.';
      } catch {
        input.hidden = false;
        input.focus();
        input.select();
        feedback.textContent = 'Copy the selected tracking link.';
      }
    };
    document.getElementById('track-order').href = url.href;
    input.value = url.href;
    document.getElementById('copy-tracking').onclick = copy;
    document.getElementById('share-tracking').onclick = async () => {
      if (!navigator.share) return copy();
      try {
        await navigator.share({ title: 'Track your Pulpoffe order', url: url.href });
      } catch (error) {
        if (error.name !== 'AbortError') await copy();
      }
    };
    document.getElementById('tracking-actions').hidden = false;
  }

  return { headers, page, remember, get, clearBasket, verifyPayment, finishPayment, setupTracking };
})();
