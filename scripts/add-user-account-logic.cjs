const fs = require('fs');
const path = require('path');

const fbPath = path.resolve(__dirname, '../dist/feedback.js');
let fb = fs.readFileSync(fbPath, 'utf8');

const userAccountLogic = `
// ─── Universal Header User Profile & Google 1-Click Login ───
window.addEventListener('DOMContentLoaded', () => {
  const userBtn = document.getElementById('header-user-btn');
  const userBadge = document.getElementById('header-user-badge');
  const userDropdown = document.getElementById('header-user-dropdown');
  const popoverContent = document.getElementById('user-popover-content');

  function getActiveUser() {
    try {
      return JSON.parse(localStorage.getItem('pulpoffe_user') || 'null');
    } catch {
      return null;
    }
  }

  function renderUserPopover() {
    if (!popoverContent) return;
    const user = getActiveUser();

    if (user && user.email) {
      const name = user.name || user.email.split('@')[0];
      const initials = name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || 'P';
      if (userBadge) {
        userBadge.textContent = name.split(' ')[0];
        userBadge.style.display = 'inline-block';
      }

      popoverContent.innerHTML = \`
        <div class="user-popover-header logged-in">
          <div class="user-avatar-circle">\${initials}</div>
          <div style="min-width:0;flex:1">
            <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${name}</strong>
            <p style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${user.email}</p>
          </div>
        </div>
        <div class="popover-menu-links">
          <a href="account.html">📦 My Orders &amp; Shipments</a>
          <a href="account.html#enquiries">✉️ My B2B Enquiries</a>
          <a href="cart.html">🛒 View Shopping Basket</a>
          <a href="checkout.html">💳 Instant Checkout</a>
        </div>
        <div class="popover-footer">
          <span>Signed in</span>
          <button type="button" id="header-signout-btn" class="popover-signout-btn">Sign Out</button>
        </div>
      \`;

      document.getElementById('header-signout-btn')?.addEventListener('click', () => {
        try {
          localStorage.removeItem('pulpoffe_user');
          localStorage.removeItem('pulpoffe_token');
        } catch {}
        renderUserPopover();
        window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed'));
        if (location.pathname.includes('account.html')) location.reload();
      });
    } else {
      if (userBadge) {
        userBadge.textContent = 'Sign In';
        userBadge.style.display = 'inline-block';
      }

      popoverContent.innerHTML = \`
        <div class="user-popover-header">
          <strong>Customer Account</strong>
          <p>Sign in to save delivery addresses and track your Kodagu roasts.</p>
        </div>
        <a href="account.html" class="email-signin-btn">Sign In with Password →</a>
        <div class="popover-footer">
          <span>New customer?</span>
          <a href="account.html">Create Account</a>
        </div>
      \`;
    }
  }

  renderUserPopover();
  window.addEventListener('pulpoffe:auth-changed', renderUserPopover);

  userBtn?.addEventListener('click', e => {
    e.stopPropagation();
    if (!userDropdown) return;
    const isHidden = userDropdown.hidden;
    userDropdown.hidden = !isHidden;
    userBtn.classList.toggle('active', isHidden);
  });

  document.addEventListener('click', e => {
    if (userDropdown && !userDropdown.hidden && !e.target.closest('.user-menu-wrap')) {
      userDropdown.hidden = true;
      userBtn?.classList.remove('active');
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && userDropdown && !userDropdown.hidden) {
      userDropdown.hidden = true;
      userBtn?.classList.remove('active');
    }
  });
});
`;

if (!fb.includes('Universal Header User Profile')) {
  fb = fb.replace(/\}\)\(\);?\s*$/, userAccountLogic + '\n})();\n');
  fs.writeFileSync(fbPath, fb, 'utf8');
  console.log('Appended user account logic to dist/feedback.js');
} else {
  console.log('User account logic already present in dist/feedback.js');
}
