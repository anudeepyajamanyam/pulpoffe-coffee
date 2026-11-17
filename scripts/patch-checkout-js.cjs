const fs = require('fs');
const path = require('path');

const jsPath = path.resolve(__dirname, '../dist/checkout.js');
let js = fs.readFileSync(jsPath, 'utf8');

// Update resolveItem in dist/checkout.js to use window.OFFICIAL_PRODUCTS
const oldResolveStart = 'function resolveItem(id) {';
const oldResolveEnd = '// Load basket';

const startIdx = js.indexOf(oldResolveStart);
const endIdx = js.indexOf(oldResolveEnd);

if (startIdx !== -1 && endIdx !== -1) {
  const newResolveCode = `function resolveItem(id) {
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
      pack: \`\${packSize} pack\`,
      image: p.image || 'media/products/gold-caramel.webp'
    };
  }

  `;
  js = js.slice(0, startIdx) + newResolveCode + js.slice(endIdx);
  console.log('Updated resolveItem in dist/checkout.js');
}

// Update item row rendering to use .checkout-item-thumb and clean compact styling
const oldRenderItemsStart = 'const row = document.createElement(\'div\');';
const oldRenderItemsEnd = 'const shipping = subtotal >= 1000 ? 0 : 60;';

const rStartIdx = js.indexOf(oldRenderItemsStart);
const rEndIdx = js.indexOf(oldRenderItemsEnd);

if (rStartIdx !== -1 && rEndIdx !== -1) {
  const newRenderCode = `const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(0,0,0,0.06)';

      const img = document.createElement('img');
      img.src = p.image || 'media/products/gold-caramel.webp';
      img.alt = p.name;
      img.className = 'checkout-item-thumb';
      img.onerror = function() { this.src = 'media/products/gold-caramel.webp'; };

      const details = document.createElement('div');
      details.style.cssText = 'flex:1;min-width:0';
      details.innerHTML = \`
        <strong style="display:block;font-size:0.86rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2">\${p.name}</strong>
        <span style="font-size:0.75rem;color:var(--muted)">\${p.pack} · Qty: \${qty}</span>
      \`;

      const price = document.createElement('strong');
      price.style.cssText = 'font-size:0.88rem;color:var(--ink);white-space:nowrap';
      price.textContent = inr(lineTotal);

      row.append(img, details, price);
      host.append(row);
    }
  }

  `;
  js = js.slice(0, rStartIdx) + newRenderCode + js.slice(rEndIdx);
  console.log('Updated item rendering in dist/checkout.js');
}

fs.writeFileSync(jsPath, js, 'utf8');
