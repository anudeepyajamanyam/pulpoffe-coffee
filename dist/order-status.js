/**
 * PULPOFFE — AMAZON / MYNTRA STYLE LIVE ORDER TRACKER
 * Preserves tokenized X-Order-Tracking privacy verification while rendering
 * milestone stepper, estimated arrival window, hub timeline, and item breakdown.
 */
(() => {
  const orderId = new URLSearchParams(location.search).get('orderId');
  const token = location.hash.slice(1);

  const bannerEl = document.getElementById('track-state-banner');
  const dashboardEl = document.getElementById('track-dashboard');
  const statusMessage = document.getElementById('tracking-status');
  const refreshBtn = document.getElementById('tracking-refresh');
  const fallbackRefreshBtn = document.getElementById('tracking-refresh-fallback');
  const heroTopEl = document.getElementById('track-hero-top');
  const stagePillEl = document.getElementById('track-stage-pill');
  const etaHeadingEl = document.getElementById('track-eta-heading');
  const etaSubEl = document.getElementById('track-eta-sub');
  const railFillEl = document.getElementById('track-rail-fill');
  const stepsEl = document.getElementById('tracking-steps');
  const activityEl = document.getElementById('activity-timeline');
  const lastCheckedEl = document.getElementById('track-last-checked');
  const copyBtn = document.getElementById('track-copy-btn');
  const shareBtn = document.getElementById('track-share-btn');

  const STAGES = [
    {
      key: 'pending',
      pill: 'ORDER PLACED · PENDING PACK',
      label: 'Order Placed',
      icon: '✓',
      shortDesc: 'Pending pack at Kodagu estate',
      hubTitle: 'Order Placed & Payment Verified — Pending Pack',
      hubDesc: 'Your payment is verified and assigned to a single-origin Kodagu roast batch.'
    },
    {
      key: 'packed',
      pill: 'PACKED AT KODAGU ESTATE',
      label: 'Packed at Estate',
      icon: '📦',
      shortDesc: 'Nitrogen-flushed & foil-sealed',
      hubTitle: 'Hand-Packed & Quality Checked — Kodagu (1,000m)',
      hubDesc: 'Freshly sealed in barrier foil pouches with moisture-lock dispatch boxing.'
    },
    {
      key: 'shipped',
      pill: 'SHIPPED VIA EXPRESS COURIER',
      label: 'Shipped',
      icon: '🚚',
      shortDesc: 'In transit via Express Courier',
      hubTitle: 'Shipped via Direct Express Courier',
      hubDesc: 'Handed over to courier carrier from Karnataka regional hub and on its way.'
    },
    {
      key: 'delivered',
      pill: 'DELIVERED',
      label: 'Delivered',
      icon: '🏠',
      shortDesc: 'Safely delivered to destination',
      hubTitle: 'Delivered to Recipient',
      hubDesc: 'Shipment delivered safely. Enjoy your freshly brewed Kodagu cup!'
    }
  ];

  function resolveProductImage(item) {
    const id = String(item?.id || item?.name || '').toLowerCase();
    if (id.includes('silver-agglo-pure') || id.includes('agglo pure')) return 'media/products/silver-agglo-pure.webp';
    if (id.includes('agglo-prime70') || id.includes('agglo prime')) return 'media/products/silver-agglo-prime70.webp';
    if (id.includes('agglo-imperial60') || id.includes('agglo imperial')) return 'media/products/silver-agglo-imperial60.webp';
    if (id.includes('prime70') || id.includes('prime 70')) return 'media/products/silver-prime70.webp';
    if (id.includes('imperial60') || id.includes('imperial 60')) return 'media/products/silver-imperial60.webp';
    if (id.includes('silver')) return 'media/products/silver-agglo-pure.webp';
    if (id.includes('spiced')) return 'media/products/diamond-spiced.webp';
    if (id.includes('freeze') || id.includes('diamond')) return 'media/products/diamond-freeze_dried.webp';
    if (id.includes('almond')) return 'media/products/gold-almond.webp';
    if (id.includes('berry')) return 'media/products/gold-berry.webp';
    if (id.includes('caramel')) return 'media/products/gold-caramel.webp';
    if (id.includes('cardamom')) return 'media/products/gold-cardamom.webp';
    if (id.includes('hazelnut')) return 'media/products/gold-hazelnut.webp';
    if (id.includes('mint')) return 'media/products/gold-mint.webp';
    if (id.includes('vanilla')) return 'media/products/gold-vanilla.webp';
    return 'media/products/gold-choco-orange.webp';
  }

  function formatDate(iso, withTime = false) {
    if (!iso) return '—';
    try {
      const opts = withTime
        ? { dateStyle: 'medium', timeStyle: 'short' }
        : { weekday: 'short', day: 'numeric', month: 'short' };
      return new Date(iso).toLocaleString('en-IN', opts);
    } catch {
      return iso;
    }
  }

  function formatEtaWindow(paidIso) {
    const base = paidIso ? new Date(paidIso) : new Date();
    const minEta = new Date(base.getTime() + 3 * 86400000);
    const maxEta = new Date(base.getTime() + 5 * 86400000);
    return `${formatDate(minEta)} – ${formatDate(maxEta)}`;
  }

  function renderOrder(order) {
    bannerEl.hidden = true;
    dashboardEl.hidden = false;

    const normalizedStatus = String(order.fulfillmentStatus || 'pending').trim().toLowerCase();
    const matchedIdx = STAGES.findIndex(s => s.key === normalizedStatus);
    const currentIdx = matchedIdx >= 0 ? matchedIdx : 0;
    const isCancelledOrRefunded = order.paymentStatus === 'refunded' || normalizedStatus === 'cancelled';

    // Meta Strip
    document.getElementById('meta-order-id').textContent = '#' + order.orderId;
    document.getElementById('meta-placed-date').textContent = formatDate(order.paidAt, true);
    document.getElementById('meta-route').textContent = order.destinationCity
      ? `Kodagu Estates → ${order.destinationCity}`
      : 'Kodagu Estates (1,000m) → Customer';
    document.getElementById('meta-total').textContent = order.total
      ? `₹${Number(order.total).toLocaleString('en-IN')} (${order.paymentStatus === 'refunded' ? 'Refunded' : 'Paid'})`
      : (order.paymentStatus === 'refunded' ? 'Refunded' : 'Paid ✓');

    const stepperWrap = stepsEl.closest('.track-stepper-wrap');
    const existingCancelBanner = stepperWrap?.querySelector('.track-cancelled-banner');
    if (existingCancelBanner) existingCancelBanner.remove();
    const railBg = stepperWrap?.querySelector('.track-rail-bg');
    if (railBg) railBg.style.display = isCancelledOrRefunded ? 'none' : '';

    // Hero Top Status
    if (isCancelledOrRefunded) {
      heroTopEl.classList.add('is-cancelled');
      const label = order.paymentStatus === 'refunded' ? 'Order Refunded' : 'Order Cancelled';
      stagePillEl.textContent = '● ' + label.toUpperCase();
      etaHeadingEl.textContent = label;
      etaSubEl.textContent = `Order #${order.orderId} is cancelled and no longer active for dispatch (updated ${formatDate(order.updatedAt || order.paidAt, true)}).`;
      railFillEl.style.width = '0%';

      if (stepperWrap) {
        const notice = document.createElement('div');
        notice.className = 'track-cancelled-banner';
        notice.innerHTML = `<span style="font-size:1.25rem" aria-hidden="true">⚠</span><div><strong>${label}</strong> — Fulfilment was halted on ${formatDate(order.updatedAt || order.paidAt, true)}. Contact <a href="contact.html?type=general" style="color:inherit;text-decoration:underline">estate support</a> if you need assistance.</div>`;
        stepperWrap.insertBefore(notice, stepperWrap.firstChild);
      }
    } else {
      heroTopEl.classList.remove('is-cancelled');
      const stage = STAGES[currentIdx] || STAGES[0];
      stagePillEl.textContent = `● ${stage.pill || stage.label.toUpperCase()}`;

      if (stage.key === 'delivered') {
        etaHeadingEl.textContent = 'Delivered ✓';
        etaSubEl.textContent = `Order #${order.orderId} was delivered on ${formatDate(order.updatedAt || order.paidAt, true)}.`;
      } else {
        etaHeadingEl.textContent = `Arriving ${formatEtaWindow(order.paidAt)}`;
        etaSubEl.textContent = `Current stage: ${stage.label} — ${stage.shortDesc}.`;
      }
      const pct = (currentIdx / (STAGES.length - 1)) * 100;
      railFillEl.style.width = pct + '%';
    }

    // Horizontal / Mobile Visual Stepper
    const isAllComplete = !isCancelledOrRefunded && normalizedStatus === 'delivered';
    stepsEl.replaceChildren(...STAGES.map((stage, idx) => {
      const li = document.createElement('li');
      const isDone = !isCancelledOrRefunded && (isAllComplete || idx < currentIdx);
      const isCurrent = !isCancelledOrRefunded && !isAllComplete && idx === currentIdx;
      li.className = 'track-step' + (isDone ? ' is-done' : '') + (isCurrent ? ' is-current' : '');
      if (isCurrent) li.setAttribute('aria-current', 'step');

      const node = document.createElement('div');
      node.className = 'track-node';
      node.textContent = isDone ? '✓' : stage.icon;

      const body = document.createElement('div');
      const lbl = document.createElement('div');
      lbl.className = 'track-step-label';
      lbl.textContent = stage.label;

      const desc = document.createElement('div');
      desc.className = 'track-step-desc';
      desc.textContent = stage.shortDesc;

      body.append(lbl, desc);
      if (isDone || isCurrent) {
        const tm = document.createElement('div');
        tm.className = 'track-step-time';
        if (idx === 0) tm.textContent = formatDate(order.paidAt, true);
        else if (isAllComplete && idx === STAGES.length - 1) tm.textContent = 'Delivered ' + formatDate(order.updatedAt || order.paidAt, true);
        else if (isCurrent) tm.textContent = 'Updated ' + formatDate(order.updatedAt || order.paidAt, true);
        else tm.textContent = 'Completed ✓';
        body.append(tm);
      }

      li.append(node, body);
      return li;
    }));

    // Activity Log Timeline (reverse chronological, newest/current at top)
    activityEl.replaceChildren();
    const timelineItems = isCancelledOrRefunded
      ? [{
          title: order.paymentStatus === 'refunded' ? 'Payment Refunded' : 'Order Cancelled',
          detail: 'This shipment has been closed. Please reach out to hello@pulpoffe.com for assistance.',
          meta: formatDate(order.updatedAt || order.paidAt, true),
          done: false,
          active: true
        }]
      : STAGES.map((stage, idx) => {
          const completed = idx < currentIdx || (stage.key === 'delivered' && currentIdx === 3);
          const active = idx === currentIdx && !(stage.key === 'delivered' && currentIdx === 3);
          const meta = idx === 0
            ? `Kodagu Estate Desk · ${formatDate(order.paidAt, true)}`
            : idx <= currentIdx
              ? `Updated ${formatDate(order.updatedAt || order.paidAt, true)}`
              : 'Upcoming Milestone';
          return {
            title: stage.hubTitle,
            detail: stage.hubDesc,
            meta,
            done: completed,
            active
          };
        }).reverse();

    timelineItems.forEach(entry => {
      const row = document.createElement('div');
      row.className = 'activity-item' + (entry.done ? ' is-completed' : '') + (entry.active ? ' is-active' : '');
      row.innerHTML = `
        <div class="activity-dot"></div>
        <div class="activity-title"></div>
        <div class="activity-detail"></div>
        <div class="activity-meta"></div>
      `;
      row.querySelector('.activity-title').textContent = entry.title;
      row.querySelector('.activity-detail').textContent = entry.detail;
      row.querySelector('.activity-meta').textContent = entry.meta;
      activityEl.append(row);
    });

    // Shipment Items Breakdown
    const itemsHost = document.getElementById('ship-items-list');
    const countEl = document.getElementById('ship-item-count');
    const summaryBox = document.getElementById('ship-summary-box');
    const items = Array.isArray(order.items) ? order.items : [];
    itemsHost.replaceChildren();

    if (items.length) {
      let qtySum = 0;
      items.forEach(item => {
        const qty = Number(item.qty || 1);
        qtySum += qty;
        const unitPrice = Number(item.price || item.unitPrice || 0);
        const lineTotal = unitPrice * qty;

        const row = document.createElement('div');
        row.className = 'ship-item-row';
        const img = document.createElement('img');
        img.className = 'ship-item-img';
        img.src = resolveProductImage(item);
        img.alt = item.name || 'Coffee item';

        const meta = document.createElement('div');
        meta.style.flex = '1';
        const nameEl = document.createElement('div');
        nameEl.style.fontWeight = '600';
        nameEl.style.fontSize = '0.93rem';
        nameEl.textContent = item.name || 'Kodagu Single-Origin Coffee';
        const subEl = document.createElement('div');
        subEl.style.fontSize = '0.79rem';
        subEl.style.color = 'var(--muted)';
        subEl.textContent = `Pack: ${item.pack || 'Standard'} · Qty: ${qty}`;
        meta.append(nameEl, subEl);

        const priceEl = document.createElement('div');
        priceEl.style.fontWeight = '700';
        priceEl.style.fontSize = '0.94rem';
        priceEl.textContent = lineTotal > 0 ? '₹' + lineTotal.toLocaleString('en-IN') : '';

        row.append(img, meta, priceEl);
        itemsHost.append(row);
      });
      countEl.textContent = qtySum + (qtySum === 1 ? ' item' : ' items');

      if (order.total > 0) {
        summaryBox.hidden = false;
        document.getElementById('ship-subtotal').textContent = '₹' + Number(order.subtotal || order.total).toLocaleString('en-IN');
        document.getElementById('ship-delivery').textContent = Number(order.shipping || 0) === 0 ? 'FREE' : '₹' + Number(order.shipping).toLocaleString('en-IN');
        document.getElementById('ship-total').textContent = '₹' + Number(order.total).toLocaleString('en-IN');
      }
    } else {
      countEl.textContent = 'Verified Parcel';
      itemsHost.innerHTML = '<p style="margin:0;color:var(--muted);font-size:0.88rem">Verified Pulpoffe coffee parcel ready for dispatch from Kodagu Estates.</p>';
    }

    if (lastCheckedEl) {
      lastCheckedEl.textContent = 'Status synced at ' + new Date().toLocaleTimeString('en-IN', { timeStyle: 'short' });
    }
  }

  let inFlight = false;
  let hasRendered = false;

  async function loadTracking(options = {}) {
    const silent = Boolean(options?.silent);
    if (inFlight) return;
    inFlight = true;

    if (!silent && refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.classList.add('is-refreshing');
    }
    if (!silent && fallbackRefreshBtn) fallbackRefreshBtn.disabled = true;

    try {
      if (!orderId || !/^[a-f0-9]{64}$/.test(token)) {
        bannerEl.hidden = false;
        dashboardEl.hidden = true;
        statusMessage.textContent = 'Open the complete tracking link from your order confirmation page or email.';
        return;
      }

      const response = await fetch('/api/order-tracking?orderId=' + encodeURIComponent(orderId) + '&_t=' + Date.now(), {
        cache: 'no-store',
        headers: { 'X-Order-Tracking': token },
        signal: AbortSignal.timeout(8_000)
      });

      if (response.status === 404) {
        bannerEl.hidden = false;
        dashboardEl.hidden = true;
        statusMessage.textContent = 'This order tracking link is unavailable or has expired.';
        return;
      }
      if (!response.ok) throw new Error('Unable to load tracking');

      const order = await response.json();
      renderOrder(order);
      hasRendered = true;
    } catch {
      if (!silent || !hasRendered) {
        bannerEl.hidden = false;
        dashboardEl.hidden = true;
        statusMessage.textContent = 'Unable to load order status right now. Please try again.';
        if (fallbackRefreshBtn) fallbackRefreshBtn.hidden = false;
      }
    } finally {
      inFlight = false;
      if (!silent && refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove('is-refreshing');
      }
      if (!silent && fallbackRefreshBtn) fallbackRefreshBtn.disabled = false;
    }
  }

  refreshBtn?.addEventListener('click', () => loadTracking({ silent: false }));
  fallbackRefreshBtn?.addEventListener('click', () => loadTracking({ silent: false }));

  // Auto-sync live status when switching back from Admin tab or browser cache, plus gentle polling
  window.addEventListener('focus', () => {
    if (document.visibilityState === 'visible') loadTracking({ silent: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') loadTracking({ silent: true });
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) loadTracking({ silent: true });
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') loadTracking({ silent: true });
  }, 10000);

  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      const prev = copyBtn.textContent;
      copyBtn.textContent = '✓ Copied';
      setTimeout(() => { copyBtn.textContent = prev; }, 2200);
    } catch {}
  });

  shareBtn?.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Track Pulpoffe Order #${orderId || ''}`, url: location.href });
        return;
      } catch {}
    }
    copyBtn?.click();
  });

  loadTracking({ silent: false });
})();
