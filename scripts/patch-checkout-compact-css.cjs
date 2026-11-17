const fs = require('fs');
const path = require('path');

const cssPath = path.resolve(__dirname, '../dist/brand/v2-tokens.css');
let css = fs.readFileSync(cssPath, 'utf8');

// Replace checkout section in v2-tokens.css
const oldCheckoutStart = '/* ─── Dedicated Multi-Step Checkout Page ─── */';
const oldCheckoutEnd = '/* ─── Persistent Card Quantity Controller (Add to Basket + Remove) ─── */';

const startIdx = css.indexOf(oldCheckoutStart);
const endIdx = css.indexOf(oldCheckoutEnd);

if (startIdx === -1 || endIdx === -1) {
  console.error('Could not find checkout section bounds in v2-tokens.css');
  process.exit(1);
}

const newCheckoutCss = `/* ─── Dedicated Multi-Step Checkout Page (Compact Luxury Styling) ─── */
.checkout-page {
  background: var(--bg) !important;
  color: var(--ink) !important;
  min-height: 100vh;
}

.checkout-container {
  max-width: 1040px !important;
  margin: 24px auto 60px !important;
  padding: 0 16px !important;
}

/* Force override any global h2 clamp rules for checkout */
.checkout-page h1,
.checkout-container h1 {
  font-family: var(--disp) !important;
  font-size: 1.6rem !important;
  line-height: 1.2 !important;
  color: var(--ink) !important;
  margin: 0 !important;
}

.checkout-page h2,
.checkout-container h2,
.checkout-step-card h2,
.checkout-step-title {
  font-family: var(--disp) !important;
  font-size: 1.1rem !important;
  line-height: 1.25 !important;
  font-weight: 600 !important;
  color: var(--ink) !important;
  margin: 0 !important;
}

.checkout-breadcrumb-bar {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  flex-wrap: wrap !important;
  gap: 12px !important;
  margin-bottom: 20px !important;
  padding-bottom: 14px !important;
  border-bottom: 1px solid var(--line) !important;
}

.checkout-breadcrumb-steps {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  font-size: 0.82rem !important;
  color: var(--muted) !important;
}

.checkout-grid {
  display: grid !important;
  grid-template-columns: 1.35fr 1fr !important;
  gap: 28px !important;
  align-items: start !important;
}

/* Unified Compact Step Cards */
.checkout-step-card {
  background: #FFFFFF !important;
  border: 1px solid var(--line) !important;
  border-radius: 10px !important;
  padding: 20px 22px !important;
  margin-bottom: 16px !important;
  box-shadow: 0 2px 10px rgba(0,0,0,0.02) !important;
  transition: border-color 0.15s ease !important;
}

.checkout-step-header {
  display: flex !important;
  align-items: center !important;
  gap: 10px !important;
  margin-bottom: 16px !important;
  border-bottom: 1px solid var(--line) !important;
  padding-bottom: 12px !important;
}

.checkout-step-num {
  width: 24px !important;
  height: 24px !important;
  border-radius: 50% !important;
  background: var(--ink) !important;
  color: #FFFFFF !important;
  font-family: var(--disp) !important;
  font-weight: 700 !important;
  font-size: 0.78rem !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0 !important;
}

.checkout-step-subtitle {
  font-size: 0.76rem !important;
  color: var(--muted) !important;
  margin: 2px 0 0 !important;
  display: block !important;
}

.checkout-form-grid {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 12px 14px !important;
}

.checkout-form-group {
  display: flex !important;
  flex-direction: column !important;
  gap: 4px !important;
}

.checkout-form-group label {
  font-size: 0.78rem !important;
  font-weight: 600 !important;
  color: var(--ink) !important;
  margin: 0 !important;
}

.checkout-form-group input,
.checkout-form-group select {
  width: 100% !important;
  height: 38px !important;
  padding: 8px 12px !important;
  border: 1px solid var(--line) !important;
  border-radius: 6px !important;
  background: #FFFFFF !important;
  color: var(--ink) !important;
  font: inherit !important;
  font-size: 0.88rem !important;
  transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
  box-sizing: border-box !important;
}

.checkout-form-group input:focus,
.checkout-form-group select:focus {
  outline: none !important;
  border-color: var(--accent) !important;
  box-shadow: 0 0 0 2px rgba(200, 157, 102, 0.18) !important;
}

/* Shipping Option Row */
.checkout-shipping-row {
  background: rgba(200, 157, 102, 0.06) !important;
  border: 1px solid var(--honey) !important;
  border-radius: 8px !important;
  padding: 12px 14px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 12px !important;
}

/* Compact Sticky Order Summary */
.checkout-summary-sticky {
  background: #FFFFFF !important;
  border: 1px solid var(--line) !important;
  border-radius: 10px !important;
  padding: 20px 22px !important;
  box-shadow: 0 4px 16px rgba(0,0,0,0.03) !important;
  position: sticky !important;
  top: 96px !important;
}

.checkout-summary-header {
  display: flex !important;
  justify-content: space-between !important;
  align-items: center !important;
  margin-bottom: 14px !important;
  padding-bottom: 12px !important;
  border-bottom: 1px solid var(--line) !important;
}

.checkout-item-thumb {
  width: 44px !important;
  height: 44px !important;
  object-fit: contain !important;
  border-radius: 6px !important;
  background: #FAF7F2 !important;
  border: 1px solid var(--line) !important;
  padding: 2px !important;
  flex-shrink: 0 !important;
}

.checkout-pay-btn {
  width: 100% !important;
  justify-content: center !important;
  padding: 13px 20px !important;
  font-size: 0.98rem !important;
  font-weight: 600 !important;
  border-radius: 6px !important;
  background: var(--honey) !important;
  color: #18100A !important;
  border: 1px solid var(--honey) !important;
  cursor: pointer !important;
  transition: all 0.15s ease !important;
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
}
.checkout-pay-btn:hover {
  background: #B89255 !important;
  transform: translateY(-1px) !important;
}

@media (max-width: 900px) {
  .checkout-grid {
    grid-template-columns: 1fr !important;
    gap: 20px !important;
  }
  .checkout-step-card {
    padding: 16px 16px !important;
  }
  .checkout-form-grid {
    grid-template-columns: 1fr !important;
  }
  .checkout-summary-sticky {
    position: static !important;
    padding: 18px 16px !important;
  }
}

`;

css = css.slice(0, startIdx) + newCheckoutCss + css.slice(endIdx);
fs.writeFileSync(cssPath, css, 'utf8');
console.log('Successfully replaced checkout CSS in dist/brand/v2-tokens.css');
