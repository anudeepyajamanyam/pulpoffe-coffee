(() => {
  const $ = s => document.querySelector(s);
  const inr = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Catalog products for resolving names, packs, prices, images
  const PRODUCTS = [
    { id: 'gold-choco-orange', name: 'Choco Orange', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 246 },
    { id: 'gold-caramel', name: 'Caramel', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 283 },
    { id: 'gold-hazelnut', name: 'Hazelnut', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 210 },
    { id: 'gold-almond', name: 'Almond', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 231 },
    { id: 'gold-vanilla', name: 'Vanilla', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 257 },
    { id: 'gold-cardamom', name: 'Cardamom', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 273 },
    { id: 'gold-cinnamon', name: 'Cinnamon', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 220 },
    { id: 'gold-berry', name: 'Berry', category: 'gold', format: 'Granular', image: 'media/products/bag-gold-mockup.webp', pack: '100g pack', price: 294 },
    { id: 'silver-prime-70-30', name: 'Agglo Prime 70', category: 'silver', format: 'Granular Blend', image: 'media/products/bag-silver-mockup.webp', pack: '100g pack', price: 151 },
    { id: 'silver-pure', name: 'Agglo Pure', category: 'silver', format: 'Pure Granular', image: 'media/products/bag-silver-mockup.webp', pack: '100g pack', price: 183 },
    { id: 'silver-imperial-60-40', name: 'Spray Imperial 60', category: 'silver', format: 'Spray Blend', image: 'media/products/bag-silver-mockup.webp', pack: '100g pack', price: 130 },
    { id: 'silver-heritage-70-30', name: 'Spray Heritage 70', category: 'silver', format: 'Spray Blend', image: 'media/products/bag-silver-mockup.webp', pack: '100g pack', price: 141 },
    { id: 'silver-spray-pure', name: 'Spray Pure', category: 'silver', format: 'Spray Pure', image: 'media/products/bag-silver-mockup.webp', pack: '100g pack', price: 172 },
    { id: 'diamond-freeze-dried-pure', name: 'Freeze-Dried Pure', category: 'diamond', format: 'Freeze-Dried', image: 'media/products/bag-diamond-mockup.webp', pack: '100g pack', price: 345 },
    { id: 'diamond-spiced-reserve', name: 'Spiced Reserve', category: 'diamond', format: 'Freeze-Dried Reserve', image: 'media/products/bag-diamond-mockup.webp', pack: '100g pack', price: 388 }
  ];

  function resolveItem(id) {
    const catalog = (typeof window !== 'undefined' && window.OFFICIAL_PRODUCTS) ? window.OFFICIAL_PRODUCTS : PRODUCTS;
    const [baseId, size] = id.split('__');
    const p = catalog.find(x => x.id === baseId || x.id === id) || {
      id,
      name: 'Kodagu Artisanal Coffee',
      price: 246,
      image: 'media/products/gold-caramel.webp',
      pack: '100g pack'
    };
    const packSize = size || '100g';
    const price = (p.prices && p.prices[packSize]) ? p.prices[packSize] : (p.price || 246);
    return {
      ...p,
      price: price,
      pack: `${packSize} pack`,
      image: p.image || 'media/products/gold-caramel.webp'
    };
  }

  // Load basket
  let basket = {};
  try {
    basket = JSON.parse(localStorage.getItem('pulpoffe-basket-v1') || localStorage.getItem('pulpoffe_basket_v1') || '{}');
  } catch {}

  const entries = Object.entries(basket);
  const totalCount = Object.values(basket).reduce((a, b) => a + b, 0);
  if ($('#header-basket-count')) $('#header-basket-count').textContent = totalCount;

  if (!entries.length) {
    if ($('#checkout-empty')) $('#checkout-empty').style.display = 'block';
    if ($('#checkout-content')) $('#checkout-content').style.display = 'none';
    return;
  }

  // Render items & totals
  const host = $('#checkout-items-list');
  let subtotal = 0;
  if (host) {
    host.replaceChildren();
    for (const [id, qty] of entries) {
      const p = resolveItem(id);
      const lineTotal = p.price * qty;
      subtotal += lineTotal;

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06)';

      const img = document.createElement('img');
      img.src = p.image || 'media/products/gold-caramel.webp';
      img.alt = p.name;
      img.className = 'checkout-item-thumb';
      img.onerror = function() { this.src = 'media/products/gold-caramel.webp'; };

      const details = document.createElement('div');
      details.style.cssText = 'flex:1;min-width:0';
      details.innerHTML = `
        <strong style="display:block;font-size:0.86rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2">${p.name}</strong>
        <span style="font-size:0.75rem;color:var(--muted)">${p.pack} · Qty: ${qty}</span>
      `;

      const price = document.createElement('strong');
      price.style.cssText = 'font-size:0.88rem;color:var(--ink);white-space:nowrap';
      price.textContent = inr(lineTotal);

      row.append(img, details, price);
      host.append(row);
    }
  }

  let shippingThreshold = 1000;
  let shippingFee = 60;
  let shipping = subtotal >= shippingThreshold ? 0 : shippingFee;
  let grandTotal = subtotal + shipping;

  function updateSummaryTotals() {
    shipping = subtotal >= shippingThreshold ? 0 : shippingFee;
    grandTotal = subtotal + shipping;
    if ($('#summary-subtotal')) $('#summary-subtotal').textContent = inr(subtotal);
    if ($('#summary-delivery')) $('#summary-delivery').textContent = shipping === 0 ? 'FREE' : inr(shipping);
    if ($('#summary-grand-total')) $('#summary-grand-total').textContent = inr(grandTotal);
    if ($('#checkout-pay-btn')) $('#checkout-pay-btn').textContent = `Proceed to Secure Payment (${inr(grandTotal)}) →`;
    if ($('#step-shipping-tag')) $('#step-shipping-tag').textContent = shipping === 0 ? 'FREE' : inr(shipping);

    const deliveryAlert = $('#checkout-delivery-alert');
    const deliveryText = $('#checkout-delivery-text');
    if (deliveryAlert && deliveryText) {
      if (subtotal >= shippingThreshold) {
        deliveryAlert.style.background = 'rgba(46, 125, 50, 0.1)';
        deliveryAlert.style.borderColor = 'rgba(46, 125, 50, 0.3)';
        deliveryText.innerHTML = '🎉 <strong>Free Express Delivery applied!</strong> Direct from Kodagu estates.';
      } else {
        const remaining = shippingThreshold - subtotal;
        deliveryText.textContent = `Add ${inr(remaining)} more for FREE Express Delivery`;
      }
    }
  }
  updateSummaryTotals();

  fetch('/api/store-config').then(r => r.ok ? r.json() : null).then(cfg => {
    if (!cfg) return;
    if (Number.isFinite(Number(cfg.freeShippingThreshold))) shippingThreshold = Number(cfg.freeShippingThreshold);
    if (Number.isFinite(Number(cfg.shippingFee))) shippingFee = Number(cfg.shippingFee);
    if (cfg.razorpayMode === 'live' && $('#chk-sim-card')) $('#chk-sim-card').hidden = true;
    updateSummaryTotals();
  }).catch(() => {});

  // Auto-fill details from localStorage (logged in or saved customer)
  function autofillUser() {
    let user = null;
    try { user = JSON.parse(localStorage.getItem('pulpoffe_user') || 'null'); } catch {}
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('pulpoffe_saved_customer') || 'null'); } catch {}

    const data = (user || saved) ? { ...(saved || {}), ...(user || {}) } : null;
    if (data) {
      if ($('#step-name') && !$('#step-name').value && data.name) $('#step-name').value = data.name;
      if ($('#step-phone') && !$('#step-phone').value && data.phone) $('#step-phone').value = data.phone;
      if ($('#step-email') && !$('#step-email').value && data.email) $('#step-email').value = data.email;
      if ($('#step-address') && !$('#step-address').value && data.address) $('#step-address').value = data.address;
      if ($('#step-pincode') && !$('#step-pincode').value && data.pincode) {
        $('#step-pincode').value = data.pincode;
        if ($('#step-pincode-status')) {
          $('#step-pincode-status').style.color = '#2E7D32';
          $('#step-pincode-status').textContent = '✓ Loaded from saved profile';
        }
      }
      if ($('#step-city') && !$('#step-city').value && data.city) $('#step-city').value = data.city;
      if ($('#step-state') && !$('#step-state').value && data.state) $('#step-state').value = data.state;
    }

    // Refresh auth banner
    if (user) {
      if ($('#chk-auth-title')) $('#chk-auth-title').textContent = `Signed in as ${user.name || user.email}`;
      if ($('#chk-auth-subtitle')) $('#chk-auth-subtitle').textContent = 'Your delivery details have been pre-filled from your account.';
      if ($('#chk-auth-actions')) {
        $('#chk-auth-actions').innerHTML = `
          <span style="font-size:0.8rem;color:#2E7D32;font-weight:600">✓ Account Active</span>
        `;
      }
    }
  }
  autofillUser();

  // PIN Code Auto-Lookup via Official India Post API
  const pinInput = $('#step-pincode');
  const cityInput = $('#step-city');
  const stateInput = $('#step-state');
  const pinStatus = $('#step-pincode-status');

  pinInput?.addEventListener('input', async e => {
    const pin = e.target.value.trim();
    if (/^[1-9][0-9]{5}$/.test(pin)) {
      if (pinStatus) {
        pinStatus.style.color = 'var(--accent)';
        pinStatus.textContent = 'Detecting city & state…';
      }
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const data = await res.json();
          if (pinInput.value.trim() !== pin) return;
          if (data?.[0]?.Status === 'Success' && data[0].PostOffice?.length) {
            const po = data[0].PostOffice[0];
            if (cityInput) cityInput.value = po.District || po.Name;
            if (stateInput) stateInput.value = po.State;
            if (pinStatus) {
              pinStatus.style.color = '#2E7D32';
              pinStatus.textContent = `✓ ${po.District || po.Name}, ${po.State}`;
            }
            return;
          }
        }
      } catch {}
      if (pinInput.value.trim() !== pin) return;
      if (pinStatus) {
        pinStatus.style.color = 'var(--accent)';
        pinStatus.textContent = 'PIN code format valid';
      }
    } else {
      if (pinStatus) pinStatus.textContent = '';
    }
  });

  $('#chk-autofill-btn')?.addEventListener('click', () => {
    const status = $('#checkout-status-msg');
    if (status) status.textContent = 'Select a saved address from your browser’s autofill suggestions, if available.';
    $('#step-name')?.focus();
  });

  // Checkout Form Submission
  $('#checkout-flow-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fieldNames = ['name', 'phone', 'email', 'address', 'pincode', 'city', 'state'];
    for (const name of fieldNames) {
      const input = $('#step-' + name);
      input.value = input.value.trim();
      if (/[\p{Cc}<>]/u.test(input.value)) input.setCustomValidity('Remove unsupported characters.');
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
    }
    const pinVal = pinInput?.value.trim() || '';
    const phoneInput = $('#step-phone');
    if (!/^(?:\+?91)?[6-9][0-9]{9}$/.test(phoneInput.value.replace(/[ ().-]/g, ''))) {
      phoneInput.setCustomValidity('Enter a valid 10-digit Indian mobile number.');
    }
    if (!form.reportValidity()) return;

    const payBtn = $('#checkout-pay-btn');
    const statusMsg = $('#checkout-status-msg');
    if (payBtn) payBtn.disabled = true;
    if (statusMsg) {
      statusMsg.style.color = 'var(--accent)';
      statusMsg.textContent = 'Connecting to secure payment gateway (Razorpay)…';
    }

    const customer = {
      name: $('#step-name').value.trim(),
      phone: $('#step-phone').value.trim(),
      email: $('#step-email').value.trim()
    };
    const street = $('#step-address').value;
    const shippingAddress = `${street}, ${cityInput.value}, ${stateInput.value} - ${pinVal}`;

    const items = entries.map(([id, qty]) => {
      const p = resolveItem(id);
      return { id, name: p.name, pack: p.pack, qty, price: p.price };
    });

    if ($('#step-save-info')?.checked) {
      try {
        localStorage.setItem('pulpoffe_saved_customer', JSON.stringify({
          ...customer,
          address: $('#step-address').value.trim(),
          pincode: pinVal,
          city: $('#step-city').value.trim(),
          state: $('#step-state').value.trim()
        }));
      } catch {}
    }

    try {
      const draft = JSON.stringify({
        customer, shippingAddress, street, pincode: pinVal,
        city: cityInput.value, state: stateInput.value, items
      });
      let idempotencyKey = 'idem_' + (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
      try {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(draft));
        const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        const saved = JSON.parse(sessionStorage.getItem('pulpoffe_checkout_idem_key') || 'null');
        if (saved?.fingerprint === fingerprint) idempotencyKey = saved.key;
        sessionStorage.setItem('pulpoffe_checkout_idem_key', JSON.stringify({ fingerprint, key: idempotencyKey }));
      } catch {}
      const r = await fetch('/api/orders/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        },
        body: draft
      });
      const orderRes = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (fieldNames.includes(orderRes.field)) {
          const input = $('#step-' + orderRes.field);
          input.setCustomValidity(orderRes.error);
          input.reportValidity();
        }
        throw new Error(orderRes?.error || 'Could not create order.');
      }

      const orderId = orderRes.orderId;
      const rzpOrderId = orderRes.rzpOrderId;

      orderFlow.remember(orderId, orderRes.accessToken);
      const confirmationUrl = orderFlow.page('order-confirmation', orderId);
      if (orderRes.status === 'paid') {
        sessionStorage.setItem('pulpoffe_checkout_pending', orderId);
        orderFlow.clearBasket(orderId);
        window.location.replace(confirmationUrl);
        return;
      }

      let paymentHandled = false;
      let paymentFailedReason = '';

      function showVerifyingLoader(title, sub) {
        const ov = $('#checkout-verifying-overlay');
        if (!ov) return;
        if (title && $('#verifying-overlay-title')) $('#verifying-overlay-title').textContent = title;
        if (sub && $('#verifying-overlay-sub')) $('#verifying-overlay-sub').textContent = sub;
        ov.hidden = false;
        ov.style.display = 'flex';
      }
      async function handleFailedOrCancelled(reasonText) {
        if (paymentHandled) return;
        paymentHandled = true;
        showVerifyingLoader('Updating order status…', 'Redirecting you to your order summary with retry options.');
        try {
          await fetch('/api/orders/fail', {
            method: 'POST',
            headers: orderFlow.headers(orderId),
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({ orderId, razorpay_order_id: rzpOrderId, reason: reasonText })
          });
        } catch {}
        sessionStorage.removeItem('pulpoffe_checkout_idem_key');
        window.location.replace(orderFlow.page('order-failed', orderId));
      }

      const options = {
        key: orderRes.key,
        amount: orderRes.amount || Math.round(grandTotal * 100),
        currency: orderRes.currency || 'INR',
        name: 'Pulpoffe Coffee',
        description: `Artisanal Coffee Order #${orderId}`,
        image: 'brand/pulpoffe-gold.svg',
        order_id: rzpOrderId,
        prefill: {
          name: customer.name,
          email: customer.email,
          contact: customer.phone
        },
        theme: { color: '#c9a56b' },
        handler: async function (response) {
          if (paymentHandled) return;
          paymentHandled = true;
          showVerifyingLoader('Verifying your payment…', 'Please wait while we confirm your order.');
          await orderFlow.finishPayment(orderId, rzpOrderId, response);
        },
        modal: {
          ondismiss: function () {
            if (paymentHandled) return;
            if (statusMsg) {
              statusMsg.style.color = '#c0392b';
              statusMsg.textContent = paymentFailedReason || 'Payment cancelled. Redirecting to order summary…';
            }
            handleFailedOrCancelled(paymentFailedReason || 'Payment cancelled by customer');
          }
        }
      };

      const isMock = rzpOrderId?.startsWith('order_demo_');
      if (!isMock && !window.Razorpay) throw new Error('Razorpay could not load. Reload the page to try again.');
      if (isMock) {
        if (statusMsg) {
          statusMsg.style.color = 'var(--accent)';
          statusMsg.textContent = 'Processing secure payment via Razorpay Sandbox…';
        }
        setTimeout(() => {
          options.handler({
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: 'pay_test_' + Math.random().toString(36).substring(2, 10)
          });
        }, 800);
      } else {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (resp) {
          paymentFailedReason = resp?.error?.description || 'Payment failed at gateway';
          handleFailedOrCancelled(paymentFailedReason);
        });
        rzp.open();
      }
    } catch (err) {
      if (statusMsg) {
        statusMsg.style.color = '#c0392b';
        statusMsg.textContent = err?.message || 'Error initiating payment. Please try again.';
      }
      if (payBtn) payBtn.disabled = false;
    }
  });
})();
