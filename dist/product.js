(() => {
  const $ = s => document.querySelector(s);
  const inr = v => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(v);
  const storageKey = 'pulpoffe-basket-v1';
  let basket = {};

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const [id, count] of Object.entries(saved)) {
        const n = Number(count);
        if (Number.isInteger(n) && n > 0) basket[id] = Math.min(n, 99);
      }
    }
  } catch {}

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(basket)); } catch {}
    document.querySelectorAll('.basket-count').forEach(n => {
      n.textContent = Object.values(basket).reduce((a, b) => a + b, 0);
    });
  }
  persist();

  // Find product from catalog
  const catalog = window.OFFICIAL_PRODUCTS || [];
  const params = new URLSearchParams(location.search);
  let productId = params.get('id') || (location.hash ? location.hash.replace('#product=', '').replace('#', '') : null) || 'gold-caramel';
  let activeSize = params.get('size') || '100g';

  let product = catalog.find(p => p.id === productId);
  if (!product) {
    product = catalog[0] || {
      id: 'gold-caramel',
      name: 'Caramel',
      range: 'Gold Range · Granular',
      price: 283,
      prices: { '100g': 283, '200g': 566, '250g': 708, '500g': 1415 },
      flavorNotes: ['Caramel', 'Brown Sugar', 'Toasted Nuts', 'Cream'],
      description: 'Silky caramel sweetness with a buttery toasted finish that lingers long. Pure artisanal comfort.',
      origin: 'Kodagu, Karnataka',
      image: 'media/products/gold-caramel.webp'
    };
  }

  // Populate Page Headings & Metadata
  document.title = `${product.name} (${product.range}) — Pulpoffe Coffee`;
  $('#page-title').textContent = `${product.name} — Pulpoffe Kodagu Coffee`;
  $('#crumb-range').textContent = product.range.split('·')[0].trim();
  $('#crumb-name').textContent = product.name;

  // Populate Gallery & Auto-Slide
  $('#p-badge').textContent = product.range;
  $('#p-image').src = product.image || 'media/products/gold-caramel.webp';
  $('#p-image').alt = `${product.name} Single-Origin Kodagu Coffee Packaging`;
  $('#p-origin').textContent = product.origin || 'Kodagu, Karnataka';
  $('#p-rating').textContent = `★ ${product.rating || '4.8'} / 5.0`;

  let galleryTimer = null;
  function initGallery(imagesArr) {
    if (galleryTimer) { clearInterval(galleryTimer); galleryTimer = null; }
    const imgs = (Array.isArray(imagesArr) && imagesArr.length) ? imagesArr : [product.image || 'media/products/gold-caramel.webp'];
    let cur = 0;
    const mainImg = $('#p-image');
    const thumbsHost = $('#p-thumbs');
    if (mainImg) {
      mainImg.style.transition = 'opacity 0.28s ease';
      mainImg.src = imgs[0];
    }
    if (!thumbsHost) return;
    thumbsHost.replaceChildren();
    if (imgs.length <= 1) return;

    const thumbBtns = imgs.map((src, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `width:52px;height:52px;padding:3px;border-radius:6px;background:var(--alt);cursor:pointer;border:2px solid ${idx === 0 ? 'var(--honey)' : 'var(--line)'}`;
      const im = document.createElement('img');
      im.src = src;
      im.alt = `${product.name} thumbnail ${idx + 1}`;
      im.style.cssText = 'width:100%;height:100%;object-fit:contain';
      btn.append(im);
      btn.addEventListener('click', () => showSlide(idx));
      thumbsHost.append(btn);
      return btn;
    });

    function showSlide(nextIdx) {
      cur = nextIdx;
      if (mainImg) mainImg.src = imgs[cur];
      thumbBtns.forEach((b, i) => { b.style.borderColor = i === cur ? 'var(--honey)' : 'var(--line)'; });
    }

    let paused = false;
    const sticky = document.querySelector('.product-gallery-sticky');
    sticky?.addEventListener('mouseenter', () => { paused = true; });
    sticky?.addEventListener('mouseleave', () => { paused = false; });
    galleryTimer = setInterval(() => {
      if (!paused) showSlide((cur + 1) % imgs.length);
    }, 3500);
  }
  initGallery(product.images);

  function renderProductDetails() {
    document.title = `${product.name} (${product.range}) — Pulpoffe Coffee`;
    $('#page-title').textContent = `${product.name} — Pulpoffe Kodagu Coffee`;
    $('#crumb-range').textContent = (product.range || 'Coffee').split('·')[0].trim();
    $('#crumb-name').textContent = product.name;
    $('#p-badge').textContent = product.range || '';
    $('#p-origin').textContent = product.origin || 'Kodagu, Karnataka';
    $('#p-rating').textContent = `★ ${product.rating || '4.8'} / 5.0`;
    $('#p-collection-tag').textContent = product.range || '';
    $('#p-title').textContent = product.name;
    $('#p-desc').textContent = product.description || product.note || '';

    const flavorHost = $('#p-flavor-tags');
    if (flavorHost) {
      flavorHost.replaceChildren();
      (product.flavorNotes || []).forEach(f => {
        const tag = document.createElement('span');
        tag.className = 'flavor-tag';
        tag.style.cssText = 'background:var(--alt);color:var(--ink);border:1px solid var(--line);font-size:0.8rem;padding:4px 10px;border-radius:14px;font-weight:500';
        tag.textContent = f;
        flavorHost.append(tag);
      });
    }

    const setMeter = (id, valId, val) => {
      const v = val != null ? val : 50;
      const bar = $(`#meter-${id}`);
      const lbl = $(`#val-${valId}`);
      if (bar) bar.style.width = `${v}%`;
      if (lbl) lbl.textContent = `${v}/100`;
    };
    setMeter('acidity', 'acidity', product.acidity);
    setMeter('body', 'body', product.body);
    setMeter('aroma', 'aroma', product.aroma);
    setMeter('sweetness', 'sweetness', product.sweetness);

    if ($('#p-temp')) $('#p-temp').textContent = product.waterTemp || '90°C';
    if ($('#p-ratio')) $('#p-ratio').textContent = product.ratio || '1.5 tsp / 150ml';
    if ($('#p-pairing')) $('#p-pairing').textContent = product.servingSuggestion || 'Best paired with warm oat milk or served black over ice.';
  }

  // Sync live DB product edits & multi-images from /api/products
  fetch('/api/products').then(r => r.ok ? r.json() : null).then(data => {
    const dbp = data?.products?.find(x => x.id === productId);
    if (!dbp) return;
    const basePrice = Number(dbp.price) || product.price || 240;
    const fallbackPrices = (product.price === basePrice && product.prices)
      ? { ...product.prices }
      : { '100g': basePrice, '200g': Math.round(basePrice * 2), '250g': Math.round(basePrice * 2.5), '500g': Math.round(basePrice * 5) };
    const dbPrices = (dbp.prices && typeof dbp.prices === 'object') ? dbp.prices : {};
    product = {
      ...product,
      ...dbp,
      id: dbp.id,
      range: dbp.range || product.range || ((dbp.group || 'gold').replace(/^./, c => c.toUpperCase()) + ' Range'),
      description: dbp.description || dbp.note || product.description || '',
      flavorNotes: Array.isArray(dbp.flavorNotes) && dbp.flavorNotes.length ? dbp.flavorNotes : (product.flavorNotes || []),
      prices: {
        '100g': Number(dbPrices['100g']) || basePrice,
        '200g': Number(dbPrices['200g']) || fallbackPrices['200g'],
        '250g': Number(dbPrices['250g']) || fallbackPrices['250g'],
        '500g': Number(dbPrices['500g']) || fallbackPrices['500g']
      }
    };
    renderProductDetails();
    updatePriceDisplay();
    if (Array.isArray(dbp.images) && dbp.images.length) {
      product.images = dbp.images;
      product.image = dbp.images[0];
      initGallery(dbp.images);
    }
  }).catch(() => {});

  // Initial population before async sync
  renderProductDetails();

  // Pack selector & Price
  const packRow = $('#p-pack-row');
  packRow.replaceChildren();

  const getSalePrice = (mrp, dp) => {
    const m = Number(mrp);
    const d = Number(dp);
    if (Number.isFinite(m) && m > 0 && Number.isFinite(d) && d > 0 && d < 100) {
      return Math.max(1, Math.round(m * (100 - d) / 100));
    }
    return m;
  };

  const getMrpPrice = () => product.prices?.[activeSize] ?? product.price ?? 283;
  const getActivePrice = () => getSalePrice(getMrpPrice(), product.discountPercent);

  function updatePriceDisplay() {
    const mrp = getMrpPrice();
    const sale = getActivePrice();
    const dp = Number(product.discountPercent);
    const pEl = $('#p-price');
    if (pEl) {
      if (Number.isFinite(dp) && dp > 0 && dp < 100 && sale < mrp) {
        pEl.innerHTML = `${inr(sale)} <s class="product-mrp-strike" style="font-size:1rem">${inr(mrp)}</s> <span style="display:inline-block;vertical-align:middle;padding:2px 8px;border-radius:4px;background:#9B2C2C;color:#fff;font-size:0.74rem;font-weight:700">${Math.round(dp)}% OFF</span>`;
      } else {
        pEl.textContent = inr(sale);
      }
    }
    $('#p-pack-label').textContent = activeSize;
    const buyBtn = $('#p-buy-now-btn');
    if (buyBtn) {
      if (product.outOfStock) {
        buyBtn.disabled = true;
        buyBtn.textContent = 'Out of Stock';
        buyBtn.style.opacity = '0.55';
        buyBtn.style.cursor = 'not-allowed';
      } else {
        buyBtn.disabled = false;
        buyBtn.textContent = 'Buy Now (Instant Checkout) →';
        buyBtn.style.opacity = '';
        buyBtn.style.cursor = '';
      }
    }
    updateActionUI();
  }

  for (const size of ['100g', '200g', '250g', '500g']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pack-btn' + (size === activeSize ? ' active' : '');
    b.textContent = size;
    b.addEventListener('click', () => {
      activeSize = size;
      packRow.querySelectorAll('.pack-btn').forEach(btn => btn.classList.toggle('active', btn === b));
      updatePriceDisplay();
    });
    packRow.append(b);
  }

  // Persistent Quantity Controller UI
  const actionContainer = $('#p-action-container');

  function updateActionUI() {
    actionContainer.replaceChildren();
    if (product.outOfStock) {
      const oosBtn = document.createElement('button');
      oosBtn.type = 'button';
      oosBtn.className = 'add-basket';
      oosBtn.disabled = true;
      oosBtn.style.cssText = 'width:100%;justify-content:center;font-size:0.95rem;padding:12px';
      oosBtn.textContent = 'Out of Stock';
      actionContainer.append(oosBtn);
      return;
    }
    const variantId = `${product.id}__${activeSize}`;
    const count = basket[variantId] || basket[product.id] || 0;

    if (count > 0) {
      const qtyRow = document.createElement('div');
      qtyRow.className = 'card-qty-row';

      const ctrl = document.createElement('div');
      ctrl.className = 'card-qty-controller';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'qty-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `Decrease ${product.name} quantity`);
      minusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const actualId = basket[variantId] ? variantId : product.id;
        if (basket[actualId] > 1) {
          basket[actualId]--;
        } else {
          delete basket[actualId];
        }
        persist();
        renderBasket();
        updateActionUI();
      });

      const qtyDisplay = document.createElement('span');
      qtyDisplay.className = 'qty-display';
      qtyDisplay.textContent = `${count} (${activeSize})`;

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'qty-btn';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', `Increase ${product.name} quantity`);
      plusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const actualId = basket[variantId] ? variantId : (basket[product.id] ? product.id : variantId);
        basket[actualId] = (basket[actualId] || 0) + 1;
        persist();
        renderBasket();
        updateActionUI();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'qty-remove-btn';
      removeBtn.innerHTML = '✕';
      removeBtn.title = `Remove ${product.name} from basket`;
      removeBtn.setAttribute('aria-label', `Remove ${product.name} from basket`);
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        delete basket[variantId];
        delete basket[product.id];
        persist();
        renderBasket();
        updateActionUI();
      });

      ctrl.append(minusBtn, qtyDisplay, plusBtn);
      qtyRow.append(ctrl, removeBtn);
      actionContainer.append(qtyRow);
    } else {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'add-basket';
      addBtn.style.cssText = 'width:100%;justify-content:center;font-size:0.95rem;padding:12px';
      addBtn.textContent = 'Add to basket +';
      addBtn.setAttribute('aria-label', `Add ${product.name} (${activeSize}) to basket`);
      addBtn.addEventListener('click', () => {
        const variantId = `${product.id}__${activeSize}`;
        basket[variantId] = (basket[variantId] || 0) + 1;
        persist();
        toast({ name: `${product.name} (${activeSize})` });
        renderBasket();
        updateActionUI();
      });
      actionContainer.append(addBtn);
    }
  }

  updatePriceDisplay();

  // Buy Now (Instant Checkout)
  $('#p-buy-now-btn')?.addEventListener('click', () => {
    const variantId = `${product.id}__${activeSize}`;
    if (!basket[variantId]) {
      basket[variantId] = 1;
      persist();
    }
    window.location.href = 'checkout.html';
  });

  // Related products
  const relatedGrid = $('#related-grid');
  if (relatedGrid) {
    const others = catalog.filter(p => p.id !== product.id).slice(0, 4);
    for (const rel of others) {
      const card = document.createElement('article');
      card.className = 'product-card';

      let relSize = '100g';
      const getRelPrice = () => rel.prices?.[relSize] ?? rel.price;

      const imgWrap = document.createElement('div');
      imgWrap.className = 'product-card-img-wrap';
      imgWrap.style.cursor = 'pointer';
      
      const img = document.createElement('img');
      img.src = rel.image || 'media/products/gold-caramel.webp';
      img.alt = `${rel.name} packaging`;
      img.loading = 'lazy';
      imgWrap.append(img);

      imgWrap.addEventListener('click', () => {
        window.location.href = `product.html?id=${rel.id}&size=${relSize}`;
      });

      const copy = document.createElement('div');
      copy.style.cssText = 'padding:16px;display:flex;flex-direction:column;flex:1';

      const cat = document.createElement('p');
      cat.className = 'product-category';
      cat.textContent = rel.range;

      const h = document.createElement('h3');
      h.style.cssText = 'margin:0 0 8px;font-size:1.15rem;font-family:var(--disp);cursor:pointer';
      h.textContent = rel.name;
      h.addEventListener('click', () => {
        window.location.href = `product.html?id=${rel.id}&size=${relSize}`;
      });

      const priceVal = document.createElement('strong');
      priceVal.className = 'product-price';
      priceVal.textContent = inr(getRelPrice());

      // Pack row
      const relPackRow = document.createElement('div');
      relPackRow.className = 'pack-selector-row';
      relPackRow.style.margin = '8px 0';
      for (const sz of ['100g', '200g', '250g', '500g']) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pack-btn' + (sz === relSize ? ' active' : '');
        btn.textContent = sz;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          relSize = sz;
          relPackRow.querySelectorAll('.pack-btn').forEach(b => b.classList.toggle('active', b === btn));
          priceVal.textContent = inr(getRelPrice());
          updateRelAction();
        });
        relPackRow.append(btn);
      }

      const relPriceRow = document.createElement('div');
      relPriceRow.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;margin:4px 0 10px';
      const taxSpan = document.createElement('span');
      taxSpan.style.cssText = 'font-size:0.75rem;color:var(--muted)';
      taxSpan.textContent = '5% GST incl.';
      relPriceRow.append(priceVal, taxSpan);

      const relAction = document.createElement('div');
      relAction.className = 'card-action-wrap';

      function updateRelAction() {
        relAction.replaceChildren();
        const vId = `${rel.id}__${relSize}`;
        const cnt = basket[vId] || basket[rel.id] || 0;

        if (cnt > 0) {
          const ctrl = document.createElement('div');
          ctrl.className = 'card-qty-controller';

          const minus = document.createElement('button');
          minus.type = 'button';
          minus.className = 'qty-btn';
          minus.textContent = '−';
          minus.addEventListener('click', (e) => {
            e.stopPropagation();
            const aId = basket[vId] ? vId : rel.id;
            if (basket[aId] > 1) basket[aId]--; else delete basket[aId];
            persist();
            renderBasket();
            updateRelAction();
          });

          const qty = document.createElement('span');
          qty.className = 'qty-display';
          qty.innerHTML = `✓ <strong>${cnt}</strong>`;

          const plus = document.createElement('button');
          plus.type = 'button';
          plus.className = 'qty-btn';
          plus.textContent = '+';
          plus.addEventListener('click', (e) => {
            e.stopPropagation();
            const aId = basket[vId] ? vId : (basket[rel.id] ? rel.id : vId);
            basket[aId] = (basket[aId] || 0) + 1;
            persist();
            renderBasket();
            updateRelAction();
          });

          const rem = document.createElement('button');
          rem.type = 'button';
          rem.className = 'qty-remove-btn';
          rem.textContent = '✕';
          rem.addEventListener('click', (e) => {
            e.stopPropagation();
            delete basket[vId];
            delete basket[rel.id];
            persist();
            renderBasket();
            updateRelAction();
          });

          ctrl.append(minus, qty, plus, rem);
          relAction.append(ctrl);
        } else {
          const add = document.createElement('button');
          add.type = 'button';
          add.className = 'add-basket';
          add.textContent = 'Add to basket +';
          add.addEventListener('click', (e) => {
            e.stopPropagation();
            const vId = `${rel.id}__${relSize}`;
            basket[vId] = (basket[vId] || 0) + 1;
            persist();
            toast({ name: `${rel.name} (${relSize})` });
            renderBasket();
            updateRelAction();
          });
          relAction.append(add);
        }
      }

      updateRelAction();

      copy.append(cat, h, relPackRow, relPriceRow, relAction);
      card.append(imgWrap, copy);
      relatedGrid.append(card);
    }
  }

  // Persistent bottom-right basket bar & toast helper
  function getBasketSummary() {
    let count = 0;
    let subtotal = 0;
    for (const [id, qty] of Object.entries(basket)) {
      const n = Number(qty || 0);
      if (n <= 0) continue;
      count += n;
      const item = resolveItem(id);
      if (item && item.price) subtotal += item.price * n;
    }
    return { count, subtotal };
  }

  function renderFloatingBar(htmlText) {
    const t = $('.basket-toast');
    if (!t) return;
    if (dialog?.open) {
      t.classList.remove('visible');
      return;
    }
    t.replaceChildren();
    const msg = document.createElement('span');
    msg.innerHTML = htmlText;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'View basket →';
    btn.onclick = () => document.querySelector('.basket-open')?.click();
    t.append(msg, btn);
    t.classList.add('visible');
  }

  function syncFloatingBar(totalCount, subtotal) {
    const t = $('.basket-toast');
    if (!t) return;
    if (totalCount <= 0 || dialog?.open) {
      if (window._productToastTimer) clearTimeout(window._productToastTimer);
      t.classList.remove('visible');
      return;
    }
    if (t.dataset.flashing === '1') return;
    const label = totalCount === 1 ? '1 item' : `${totalCount} items`;
    renderFloatingBar(`🛒 <strong>${label}</strong> in basket · ${inr(subtotal)}`);
  }

  function toast(item) {
    const t = $('.basket-toast');
    if (!t) return;
    t.dataset.flashing = '1';
    renderFloatingBar(`✓ Added <strong>${item.name || 'coffee'}</strong>`);
    if (window._productToastTimer) clearTimeout(window._productToastTimer);
    window._productToastTimer = setTimeout(() => {
      delete t.dataset.flashing;
      const { count, subtotal } = getBasketSummary();
      syncFloatingBar(count, subtotal);
    }, 2400);
  }

  // Basket Drawer Handling
  const dialog = $('#basket-dialog');
  document.querySelectorAll('.basket-open').forEach(b => b.addEventListener('click', () => {
    if (dialog) {
      dialog.showModal();
      document.body.style.overflow = 'hidden';
    }
    renderBasket();
  }));

  function closeBasket() {
    if (dialog) {
      dialog.close();
      document.body.style.overflow = '';
      const { count, subtotal } = getBasketSummary();
      syncFloatingBar(count, subtotal);
    }
  }
  $('.basket-close')?.addEventListener('click', closeBasket);
  dialog?.addEventListener('cancel', () => { document.body.style.overflow = ''; });
  dialog?.addEventListener('close', () => {
    document.body.style.overflow = '';
    const { count, subtotal } = getBasketSummary();
    syncFloatingBar(count, subtotal);
  });
  dialog?.addEventListener('click', e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeBasket();
    }
  });

  function resolveItem(id) {
    if (id.includes('__')) {
      const [baseId, size] = id.split('__');
      const base = catalog.find(p => p.id === baseId);
      if (base) {
        return {
          ...base,
          id: id,
          selectedSize: size,
          name: `${base.name} (${size})`,
          pack: `${size} pack`,
          price: base.prices?.[size] ?? base.price
        };
      }
    }
    return catalog.find(p => p.id === id) || { name: id, group: 'gold', price: 0, pack: '100g' };
  }

  function renderBasket() {
    const host = $('#basket-items');
    if (!host) return;
    host.replaceChildren();
    const entries = Object.entries(basket);
    const emptyState = $('#basket-empty-state');
    if (emptyState) emptyState.hidden = entries.length > 0;
    if ($('#save-basket')) $('#save-basket').style.opacity = entries.length ? '1' : '0.5';

    let subtotal = 0;
    let totalCount = 0;
    for (const [id, count] of entries) {
      totalCount += Number(count || 0);
      const item = resolveItem(id);
      if (item && item.price) subtotal += item.price * count;

      const li = document.createElement('li');
      li.className = 'basket-item';
      li.innerHTML = `
        <div style="flex:1">
          <div style="font-weight:600;font-size:0.95rem;color:var(--ink)">${item.name}</div>
          <div style="font-size:0.8rem;color:var(--muted)">${inr(item.price)} each</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <button class="b-minus" style="width:26px;height:26px;border:1px solid var(--line);background:var(--bg);border-radius:4px;cursor:pointer">−</button>
          <span style="font-size:0.9rem;font-weight:600;min-width:20px;text-align:center">${count}</span>
          <button class="b-plus" style="width:26px;height:26px;border:1px solid var(--line);background:var(--bg);border-radius:4px;cursor:pointer">+</button>
          <button class="b-remove" style="background:none;border:none;color:var(--muted);cursor:pointer;margin-left:6px;font-size:0.9rem" title="Remove">✕</button>
        </div>
      `;

      li.querySelector('.b-minus').addEventListener('click', () => {
        if (basket[id] > 1) basket[id]--; else delete basket[id];
        persist();
        renderBasket();
        updateActionUI();
      });
      li.querySelector('.b-plus').addEventListener('click', () => {
        basket[id]++;
        persist();
        renderBasket();
        updateActionUI();
      });
      li.querySelector('.b-remove').addEventListener('click', () => {
        delete basket[id];
        persist();
        renderBasket();
        updateActionUI();
      });

      host.append(li);
    }

    const shipping = subtotal > 0 ? (subtotal >= 1000 ? 0 : 60) : 0;
    const grandTotal = subtotal + shipping;

    if ($('#breakdown-subtotal')) $('#breakdown-subtotal').textContent = inr(subtotal);
    if ($('#breakdown-shipping')) $('#breakdown-shipping').textContent = subtotal === 0 ? '₹0.00' : (shipping === 0 ? 'FREE' : '₹60.00');
    if ($('#basket-total-amount')) $('#basket-total-amount').textContent = inr(grandTotal);

    const banner = $('#delivery-progress-text');
    if (banner) {
      if (subtotal === 0) banner.textContent = 'Free express delivery on orders ₹1,000+';
      else if (subtotal < 1000) banner.textContent = `Add ${inr(1000 - subtotal)} more for FREE Delivery`;
      else banner.textContent = '✨ You\'ve unlocked FREE Express Delivery!';
    }
    syncFloatingBar(totalCount, subtotal);
  }

  renderBasket();

  // Mobile menu toggle
  const menuToggle = $('#menu-toggle');
  if (menuToggle && !menuToggle._pulpoffeNavBound) {
    menuToggle._pulpoffeNavBound = true;
    const drawer = $('#mobile-menu');
    menuToggle.addEventListener('click', () => {
      const open = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!open));
      if (drawer) drawer.hidden = open;
      const userDropdown = document.getElementById('header-user-dropdown');
      if (!open && userDropdown) userDropdown.hidden = true;
    });
    if (drawer) {
      drawer.addEventListener('click', (e) => {
        if (e.target.closest('a')) {
          menuToggle.setAttribute('aria-expanded', 'false');
          drawer.hidden = true;
        }
      });
    }
    document.addEventListener('click', (e) => {
      if (drawer && !drawer.hidden && !e.target.closest('header')) {
        menuToggle.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer && !drawer.hidden) {
        menuToggle.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
      }
    });
  }
})();
