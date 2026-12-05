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
    if (/^\d{6}$/.test(pin)) {
      if (pinStatus) {
        pinStatus.style.color = 'var(--accent)';
        pinStatus.textContent = 'Detecting city & state…';
      }
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
        if (res.ok) {
          const data = await res.json();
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
      if (pinStatus) {
        pinStatus.style.color = 'var(--accent)';
        pinStatus.textContent = 'PIN code format valid';
      }
    } else {
      if (pinStatus) pinStatus.textContent = '';
    }
  });

  // Google 1-Click Fill
  $('#chk-google-btn')?.addEventListener('click', () => {
    const mockUser = {
      name: 'Aarav Sharma',
      email: 'aarav.sharma@gmail.com',
      phone: '9876543210',
      address: '15/A, Sreenivasa Nilaya, 4th Cross',
      pincode: '560047',
      city: 'Bangalore',
      state: 'Karnataka'
    };
    try {
      localStorage.setItem('pulpoffe_user', JSON.stringify({ name: mockUser.name, email: mockUser.email, role: 'customer' }));
      localStorage.setItem('pulpoffe_saved_customer', JSON.stringify(mockUser));
      if (!localStorage.getItem('pulpoffe_token')) {
        localStorage.setItem('pulpoffe_token', 'plf_google_auth_' + Date.now());
      }
      window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed'));
    } catch {}
    autofillUser();
    if (pinStatus) {
      pinStatus.style.color = '#2E7D32';
      pinStatus.textContent = '✓ Bangalore, Karnataka';
    }
  });

  // Checkout Form Submission
  $('#checkout-flow-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const pinVal = pinInput?.value.trim() || '';
    if (!/^\d{6}$/.test(pinVal)) {
      alert('Please enter a valid 6-digit postal PIN code.');
      pinInput?.focus();
      return;
    }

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
    const shippingAddress = `${$('#step-address').value.trim()}, ${$('#step-city').value.trim()}, ${$('#step-state').value.trim()} - ${pinVal}`;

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

    let idempotencyKey = '';
    try {
      idempotencyKey = sessionStorage.getItem('pulpoffe_checkout_idem_key') || '';
      if (!idempotencyKey) {
        idempotencyKey = 'idem_' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
        sessionStorage.setItem('pulpoffe_checkout_idem_key', idempotencyKey);
      }
    } catch {
      idempotencyKey = 'idem_' + Date.now().toString(36);
    }

    try {
      const r = await fetch('/api/orders/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        },
        body: JSON.stringify({
          customer,
          shippingAddress,
          pincode: pinVal,
          city: $('#step-city').value.trim(),
          state: $('#step-state').value.trim(),
          items,
          idempotencyKey
        })
      });
      const orderRes = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(orderRes?.error || 'Could not create order.');
      }

      const orderId = orderRes.orderId;
      const rzpOrderId = orderRes.rzpOrderId;

      let paymentHandled = false;
      let paymentFailedReason = '';

      async function handleFailedOrCancelled(reasonText) {
        if (paymentHandled) return;
        paymentHandled = true;
        try {
          await fetch('/api/orders/fail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId, razorpay_order_id: rzpOrderId, reason: reasonText })
          });
        } catch {}
        try {
          localStorage.setItem('pulpoffe_failed_order', JSON.stringify({
            orderId,
            rzpOrderId,
            reason: reasonText,
            date: new Date().toISOString(),
            customer,
            address: shippingAddress,
            shippingAddress,
            items,
            subtotal,
            shipping,
            total: grandTotal
          }));
          sessionStorage.removeItem('pulpoffe_checkout_idem_key');
        } catch {}
        window.location.href = 'order-failed.html?orderId=' + encodeURIComponent(orderId) + '&reason=' + encodeURIComponent(reasonText);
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
          paymentHandled = true;
          if (statusMsg) {
            statusMsg.style.color = 'var(--accent)';
            statusMsg.textContent = 'Verifying payment signature with Pulpoffe…';
          }

          const verifyRes = await fetch('/api/orders/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId,
              razorpay_order_id: response.razorpay_order_id || rzpOrderId,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature || ''
            })
          });
          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData.verified) {
            if (statusMsg) {
              statusMsg.style.color = '#c0392b';
              statusMsg.textContent = verifyData?.error || 'Payment verification failed. Contact support with your payment ID.';
            }
            if (payBtn) payBtn.disabled = false;
            return;
          }

          if (statusMsg) {
            statusMsg.style.color = '#2E7D32';
            statusMsg.textContent = 'Payment verified! Packing your Kodagu coffee…';
          }

          const fullOrder = {
            orderId,
            rzpOrderId,
            paymentId: response.razorpay_payment_id,
            date: verifyData.order?.paidAt || new Date().toISOString(),
            customer,
            address: shippingAddress,
            shippingAddress,
            items,
            subtotal: verifyData.order?.subtotal ?? subtotal,
            tax: Math.round(((verifyData.order?.subtotal ?? subtotal) * 5 / 105) * 100) / 100,
            shipping: verifyData.order?.shipping ?? shipping,
            total: verifyData.order?.total ?? grandTotal
          };

          try {
            const orders = JSON.parse(localStorage.getItem('pulpoffe_orders_v1') || '[]');
            orders.unshift(fullOrder);
            localStorage.setItem('pulpoffe_orders_v1', JSON.stringify(orders));
            localStorage.setItem('pulpoffe_latest_order', JSON.stringify(fullOrder));
            sessionStorage.removeItem('pulpoffe_checkout_idem_key');
          } catch (e) {
            console.error(e);
          }

          // Clear basket
          try {
            localStorage.removeItem('pulpoffe-basket-v1');
            localStorage.removeItem('pulpoffe_basket_v1');
          } catch {}

          setTimeout(() => {
            window.location.href = 'order-confirmation.html?orderId=' + encodeURIComponent(orderId);
          }, 350);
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

      const selectedMode = document.querySelector('input[name="paymentMode"]:checked')?.value || 'razorpay';
      if (selectedMode === 'sim_success') {
        if (statusMsg) {
          statusMsg.style.color = '#2E7D32';
          statusMsg.textContent = 'Simulating successful payment (Test Mode)…';
        }
        setTimeout(() => {
          options.handler({
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: 'pay_sim_' + Math.random().toString(36).substring(2, 10)
          });
        }, 500);
        return;
      }
      if (selectedMode === 'sim_fail') {
        if (statusMsg) {
          statusMsg.style.color = '#c0392b';
          statusMsg.textContent = 'Simulating payment failure (Test Mode)…';
        }
        setTimeout(() => {
          handleFailedOrCancelled('Simulated payment failure (Test Mode)');
        }, 500);
        return;
      }

      const isMock = !orderRes?.key || orderRes.key.includes('DemoKey') || !window.Razorpay;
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
