(()=>{
const $ = s => document.querySelector(s);
const isContact = !!$('#enquiry-form');
const isAccount = !!$('#account-auth');
const isAdmin = !!$('#admin-auth');

const TOKEN_KEY = 'pulpoffe_token';
const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
};
const setToken = (t) => {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch {}
};

// Client-Side Simulated Storage for Static Deployments (Render / Static Sites)
const LOCAL_USERS_KEY = 'pulpoffe_local_users_v1';
const getLocalUsers = () => {
  try {
    const u = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}');
    if (!u['customer@pulpoffe.com']) {
      u['customer@pulpoffe.com'] = {
        id: 'user_customer_test',
        name: 'Aarav Sharma',
        email: 'customer@pulpoffe.com',
        password: 'Password123!',
        role: 'customer'
      };
    }
    if (!u['admin@pulpoffe.com']) {
      u['admin@pulpoffe.com'] = {
        id: 'user_admin_test',
        name: 'Pulpoffe Admin',
        email: 'admin@pulpoffe.com',
        password: 'AdminPassword123!',
        role: 'admin'
      };
    }
    return u;
  } catch { return {}; }
};
const saveLocalUsers = (users) => {
  try { localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users)); } catch {}
};

const LOCAL_ENQUIRIES_KEY = 'pulpoffe_local_enquiries_v1';
const getLocalEnquiries = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_ENQUIRIES_KEY) || '[]');
  } catch { return []; }
};
const saveLocalEnquiry = (enq) => {
  try {
    const list = getLocalEnquiries();
    list.unshift(enq);
    localStorage.setItem(LOCAL_ENQUIRIES_KEY, JSON.stringify(list));
  } catch {}
};

async function api(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { 'Authorization': 'Bearer ' + token } : {}),
    ...options.headers
  };

  let r = null;
  let text = '';
  let isJson = false;
  let parsed = null;

  try {
    r = await fetch(path, { credentials: 'same-origin', ...options, headers });
    text = await r.text();
    if (text && (text.trim().startsWith('{') || text.trim().startsWith('['))) {
      try {
        parsed = JSON.parse(text);
        isJson = true;
      } catch {}
    }
  } catch (err) {
    // Network failure / offline
  }

  // 1. If server returned valid JSON API response and was HTTP OK
  if (r && r.ok && isJson && parsed !== null) {
    if ((path === '/api/auth/login' || path === '/api/auth/register') && parsed.user) {
      if (parsed.token) setToken(parsed.token);
      try { localStorage.setItem('pulpoffe_user', JSON.stringify(parsed.user)); } catch {}
      try { window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed')); } catch {}
    }
    if (path === '/api/auth/logout') {
      setToken('');
      try { localStorage.removeItem('pulpoffe_user'); } catch {}
      try { window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed')); } catch {}
    }
    if (path === '/api/me') {
      if (parsed.authenticated && parsed.user) {
        try { localStorage.setItem('pulpoffe_user', JSON.stringify(parsed.user)); } catch {}
        try { window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed')); } catch {}
      } else {
        // Check if user has a local simulated/Google session token (never on Admin page)
        try {
          const tok = getToken();
          const uStr = localStorage.getItem('pulpoffe_user');
          if (!isAdmin && uStr && (tok.startsWith('plf_token_') || tok.startsWith('plf_google_'))) {
            return { authenticated: true, user: JSON.parse(uStr) };
          }
          localStorage.removeItem('pulpoffe_user');
          setToken('');
          window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed'));
        } catch {}
      }
    }
    return parsed;
  }

  // 2. If server returned an intentional HTTP/API error (JSON or non-JSON), never fall back silently
  if (r && !r.ok) {
    if (r.status === 401 && path.startsWith('/api/admin/')) {
      setToken('');
      try { localStorage.removeItem('pulpoffe_user'); } catch {}
      if ($('#admin-auth')) $('#admin-auth').hidden = false;
      if ($('#admin-dashboard')) $('#admin-dashboard').hidden = true;
      if ($('#admin-signout-btn')) $('#admin-signout-btn').hidden = true;
      if ($('#admin-error')) $('#admin-error').textContent = 'Your admin session expired. Please sign in again.';
    }
    const err = new Error(parsed?.error || parsed?.message || `Request failed (${r.status})`);
    err.status = r.status;
    throw err;
  }

  // Never allow admin order mutations to silently succeed on fallback
  if (path.startsWith('/api/admin/orders')) {
    const err = new Error('Unable to reach order service. Please refresh and try again.');
    err.status = r?.status || 503;
    throw err;
  }

  // 3. Fallback for Static Sites (e.g. Render static site mode, 404s, empty 200s, or offline)
  const payload = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};

  if (path === '/api/auth/login') {
    const users = getLocalUsers();
    const email = (payload.email || '').toLowerCase().trim();
    const user = users[email];
    const pass = (payload.password || '').trim();
    const isMatch = user && (user.password === payload.password || user.password === pass);
    if (!user || !isMatch) {
      const err = new Error('Incorrect email or password. Please verify your credentials.');
      err.status = 401;
      throw err;
    }
    const fakeToken = 'plf_token_' + btoa(JSON.stringify({ sub: user.id, email: user.email, name: user.name, role: user.role, exp: Date.now() + 86400000 }));
    try { localStorage.setItem('pulpoffe_user', JSON.stringify(user)); } catch {}
    return { token: fakeToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
  }

  if (path === '/api/auth/register') {
    const users = getLocalUsers();
    const email = (payload.email || '').toLowerCase().trim();
    if (users[email]) {
      const err = new Error('An account with this email already exists. Please sign in instead.');
      err.status = 409;
      throw err;
    }
    const newUser = {
      id: 'usr_' + Math.random().toString(36).substring(2, 9),
      name: (payload.name || '').trim() || email.split('@')[0],
      email: email,
      password: payload.password,
      role: email === 'admin@pulpoffe.com' ? 'admin' : 'customer'
    };
    users[email] = newUser;
    saveLocalUsers(users);
    const fakeToken = 'plf_token_' + btoa(JSON.stringify({ sub: newUser.id, email: newUser.email, name: newUser.name, role: newUser.role, exp: Date.now() + 86400000 }));
    try { localStorage.setItem('pulpoffe_user', JSON.stringify(newUser)); } catch {}
    return { token: fakeToken, user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role } };
  }

  if (path === '/api/auth/logout') {
    try { localStorage.removeItem('pulpoffe_user'); } catch {}
    return { ok: true };
  }

  if (path === '/api/me') {
    if (!token) return { authenticated: false, user: null };
    try {
      const userStr = localStorage.getItem('pulpoffe_user');
      if (userStr) return { authenticated: true, user: JSON.parse(userStr) };
    } catch {}
    return { authenticated: false, user: null };
  }

  if (path === '/api/enquiries') {
    if (options.method === 'POST') {
      const enq = {
        id: 'enq_' + Math.random().toString(36).substring(2, 9),
        ...payload,
        status: 'new',
        createdAt: new Date().toISOString()
      };
      saveLocalEnquiry(enq);
      return enq;
    }
    const all = getLocalEnquiries();
    let currentEmail = '';
    try {
      const uStr = localStorage.getItem('pulpoffe_user');
      if (uStr) currentEmail = JSON.parse(uStr).email || '';
    } catch {}
    const userEnquiries = currentEmail ? all.filter(e => (e.email || '').toLowerCase() === currentEmail.toLowerCase()) : all;
    return { enquiries: userEnquiries };
  }

  if (path === '/api/admin/enquiries') {
    return { enquiries: getLocalEnquiries() };
  }

  if (path.startsWith('/api/admin/enquiries/')) {
    const id = path.split('/').pop();
    const all = getLocalEnquiries();
    const target = all.find(e => e.id === id);
    if (target && payload.status) {
      target.status = payload.status;
      localStorage.setItem(LOCAL_ENQUIRIES_KEY, JSON.stringify(all));
    }
    return { ok: true };
  }

  if (path === '/api/admin/contact-settings' || path === '/api/contact-settings') {
    if (options.method === 'PATCH') {
      try { localStorage.setItem('pulpoffe_contact_settings_v1', JSON.stringify(payload)); } catch {}
      return payload;
    }
    try {
      const saved = JSON.parse(localStorage.getItem('pulpoffe_contact_settings_v1') || 'null');
      if (saved) return saved;
    } catch {}
    return { email: 'hello@pulpoffe.com', phone: '+91 99728 44706', address: 'Kodagu, Karnataka, India', published: true };
  }

  // Generic fallback response
  return { ok: true };
}

const identity = (async () => {
  try { return await api('/api/me'); } catch { return { authenticated: false, user: null }; }
})();

function text(el, value) { if (el) el.textContent = value ?? ''; return el; }
function node(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value !== undefined) el.textContent = value;
  return el;
}
function date(value) {
  try { return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
  catch { return value; }
}

function requestCard(request, admin = false) {
  const card = node('article', 'request-card');
  const top = node('div', 'request-top');
  const heading = node('div');
  heading.append(
    node('p', 'eyebrow', request.type === 'b2b' ? 'BUSINESS ENQUIRY' : 'GENERAL ENQUIRY'),
    node('h3', '', request.interest || 'Coffee enquiry')
  );
  const status = node('span', 'request-status ' + (request.status || 'new'), request.status || 'new');
  top.append(heading, status);
  card.append(top);

  if (admin) {
    card.append(
      node('p', 'request-person', `${request.name}${request.company ? ' · ' + request.company : ''}`),
      node('p', 'request-contact', `${request.email}${request.phone ? ' · ' + request.phone : ''}`)
    );
  }
  if (request.volume) card.append(node('p', 'request-volume', 'Requirement: ' + request.volume));
  card.append(
    node('p', 'request-message', request.message || ''),
    node('p', 'request-meta', date(request.createdAt) + ' · Reference ' + (request.id || '').slice(0, 8))
  );

  if (admin) {
    const label = node('label', 'status-editor', 'Update status');
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Status for ' + request.name);
    for (const val of ['new', 'contacted', 'quoted', 'closed']) {
      const opt = node('option', '', val[0].toUpperCase() + val.slice(1));
      opt.value = val;
      select.append(opt);
    }
    select.value = request.status || 'new';
    const result = node('span', 'status-result');
    select.addEventListener('change', async () => {
      const previous = request.status;
      select.disabled = true;
      result.textContent = 'Saving…';
      try {
        await api('/api/admin/enquiries/' + encodeURIComponent(request.id), {
          method: 'PATCH',
          body: JSON.stringify({ status: select.value })
        });
        request.status = select.value;
        status.className = 'request-status ' + request.status;
        status.textContent = request.status;
        result.textContent = 'Saved';
      } catch (e) {
        select.value = previous;
        result.textContent = e.message;
      } finally {
        select.disabled = false;
      }
    });
    label.append(select, result);
    card.append(label);
  }
  return card;
}

function applyOrderBadge(badgeEl, payStatus, fulStatus) {
  const statusLabels = {
    pending: 'Order Placed · Pending Pack',
    packed: 'Packed at Kodagu Estate',
    shipped: 'Shipped via Express Courier',
    delivered: 'Delivered',
    cancelled: 'Cancelled'
  };
  const normPay = String(payStatus || '').trim().toLowerCase();
  const normFul = String(fulStatus || 'pending').trim().toLowerCase();
  if (normPay === 'refunded') {
    badgeEl.textContent = 'Refunded';
    badgeEl.style.background = '#4a1c1c';
    badgeEl.style.color = '#f5b7b1';
    return;
  }
  if (normPay === 'failed' || normFul === 'cancelled') {
    badgeEl.textContent = normFul === 'cancelled' ? statusLabels.cancelled : 'Payment Failed';
    badgeEl.style.background = '#4a1c1c';
    badgeEl.style.color = '#f5b7b1';
    return;
  }
  if (normPay === 'created' || normPay === 'attempted') {
    badgeEl.textContent = 'Pending Payment';
    badgeEl.style.background = '#3b2e16';
    badgeEl.style.color = '#f5d598';
    return;
  }
  badgeEl.textContent = statusLabels[normFul] || normFul;
  badgeEl.style.background = '#263720';
  badgeEl.style.color = '#a3c28b';
}

function orderCard(order, admin = false, onStatusUpdated = null) {
  const card = node('article', 'request-card');
  const top = node('div', 'request-top');
  const heading = node('div');
  const payStatus = String(order.status || 'paid').toUpperCase();
  const fulStatus = String(order.fulfillmentStatus || 'pending').trim().toLowerCase();
  heading.append(
    node('p', 'eyebrow', 'ONLINE ORDER · ' + (order.orderId || order.id || 'PLF-ORD') + ' · ' + payStatus),
    node('h3', '', '₹' + Number(order.total || 0).toFixed(2))
  );
  const status = node('span', 'request-status');
  applyOrderBadge(status, order.status || 'paid', fulStatus);
  top.append(heading, status);
  card.append(top);

  const itemsText = (order.items || []).map(i => `${i.qty} × ${i.name}`).join(' · ');
  const addrText = order.shippingAddress || (typeof order.address === 'string' ? order.address : [order.address?.street, order.address?.city, order.address?.state, order.address?.pincode].filter(Boolean).join(', '));
  const custText = admin && order.customer ? `${order.customer.name || ''} (${order.customer.email || ''}, ${order.customer.phone || ''})` : '';
  if (custText) card.append(node('p', 'request-contact', 'Customer: ' + custText));
  card.append(
    node('p', 'request-person', itemsText || 'Pulpoffe artisanal coffee selection'),
    node('p', 'request-contact', 'Destination: ' + (addrText || 'India')),
    node('p', 'request-meta', date(order.paidAt || order.createdAt || order.date || Date.now()) + ' · Payment Ref: ' + (order.rzpPaymentId || order.paymentId || order.ref || 'PENDING'))
  );

  const trackHref = (order.orderId && order.trackingToken)
    ? `order-status.html?orderId=${encodeURIComponent(order.orderId)}#${order.trackingToken}`
    : '';

  if (admin && order.orderId) {
    const controls = node('div', 'admin-order-footer');
    const statusControl = node('div', 'admin-status-control');
    const selectId = 'fulfill-' + String(order.orderId).replace(/[^a-zA-Z0-9_-]/g, '');

    const statusHead = node('div', 'admin-status-head');
    const headingLabel = document.createElement('label');
    headingLabel.className = 'admin-status-heading';
    headingLabel.setAttribute('for', selectId);
    headingLabel.textContent = 'Fulfillment Status';

    const select = document.createElement('select');
    select.id = selectId;
    select.className = 'status-select';
    select.setAttribute('aria-label', 'Fulfillment status for ' + order.orderId);
    for (const value of ['pending', 'packed', 'shipped', 'delivered', 'cancelled']) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = value.charAt(0).toUpperCase() + value.slice(1);
      opt.selected = fulStatus === value;
      select.append(opt);
    }
    const feedback = node('span', 'status-feedback');
    select.addEventListener('change', async () => {
      const previous = String(order.fulfillmentStatus || 'pending').trim().toLowerCase();
      const targetValue = select.value;
      select.disabled = true;
      feedback.style.color = '';
      feedback.textContent = 'Saving…';
      try {
        const res = await api('/api/admin/orders/' + encodeURIComponent(order.orderId), {
          method: 'PATCH',
          body: JSON.stringify({ fulfillmentStatus: targetValue })
        });
        if (!res || !res.fulfillmentStatus) {
          throw new Error('Server did not confirm order status update.');
        }
        order.fulfillmentStatus = res.fulfillmentStatus;
        applyOrderBadge(status, order.status || 'paid', res.fulfillmentStatus);
        feedback.style.color = '#2E7D32';
        feedback.textContent = 'Saved ✓';
        if (typeof onStatusUpdated === 'function') onStatusUpdated();
      } catch (e) {
        select.value = previous;
        feedback.style.color = '#c0392b';
        feedback.textContent = e.message || 'Failed';
      } finally {
        select.disabled = false;
      }
    });
    statusHead.append(headingLabel, feedback);
    statusControl.append(statusHead, select);
    controls.append(statusControl);

    if (trackHref) {
      const trackLink = document.createElement('a');
      trackLink.href = trackHref;
      trackLink.target = '_blank';
      trackLink.rel = 'noopener';
      trackLink.className = 'admin-track-btn';
      trackLink.textContent = 'Track Order ↗';
      controls.append(trackLink);
    }
    card.append(controls);
  } else if (trackHref) {
    const actions = node('div', 'admin-controls');
    const trackLink = document.createElement('a');
    trackLink.href = trackHref;
    trackLink.className = 'btn s';
    trackLink.style.cssText = 'min-height:32px;padding:0 12px;font-size:0.8rem;text-decoration:none';
    trackLink.textContent = 'Track Live Status →';
    actions.append(trackLink);
    card.append(actions);
  }
  return card;
}

// ── Contact Page Logic ──
if (isContact) {
  const form = $('#enquiry-form');
  const params = new URLSearchParams(location.search);
  let user = null;

  function setType(type) {
    if (!form) return;
    const b2bType = 'b2b';
    form.elements.type.value = b2bType;
    form.elements.company.required = true;
    const companyLabel = $('#company-label');
    if (companyLabel && companyLabel.firstChild) {
      companyLabel.firstChild.textContent = 'Business / company name *';
    }
    const volumeLabel = $('#volume-label');
    if (volumeLabel) volumeLabel.hidden = false;
    const heading = $('#enquiry-heading');
    if (heading) heading.textContent = 'Let’s talk coffee.';
    const desc = $('#enquiry-description');
    if (desc) desc.textContent = 'Tell us about your business and the coffee you’re looking for.';
  }

  setType('b2b');

  try {
    const saved = JSON.parse(sessionStorage.getItem('pulpoffe-enquiry-draft') || 'null');
    if (saved && form) {
      for (const key of ['name', 'email', 'company', 'phone', 'interest', 'volume', 'message']) {
        if (typeof saved[key] === 'string' && form.elements[key]) form.elements[key].value = saved[key];
      }
      setType('b2b');
    }
    if (params.get('from') === 'basket' && form) {
      const selection = sessionStorage.getItem('pulpoffe-enquiry-selection');
      if (selection) {
        form.elements.message.value = 'I’d like to enquire about these coffees:\n\n' + selection + '\n\nPlease confirm pack sizes, prices and delivery options.';
        form.elements.interest.value = 'Multiple collections';
      }
    }
  } catch {}

  function saveDraft() {
    if (!form) return;
    try {
      const d = {};
      for (const key of ['type', 'name', 'email', 'company', 'phone', 'interest', 'volume', 'message']) {
        d[key] = form.elements[key]?.value || '';
      }
      sessionStorage.setItem('pulpoffe-enquiry-draft', JSON.stringify(d));
    } catch {}
  }

  identity.then(state => {
    user = state.user;
    const note = $('#form-auth-note');
    if (!note || !form) return;
    note.replaceChildren();
    if (user) {
      note.append(node('span', '', 'Signed in as ' + user.email));
      if (!form.elements.name.value) form.elements.name.value = user.name || '';
      if (!form.elements.email.value) form.elements.email.value = user.email;
      form.querySelector('[type=submit]').innerHTML = 'Send enquiry <span>→</span>';
    } else {
      note.append(node('span', '', 'No account needed — submit directly, or '));
      const a = node('a', 'underlined', 'sign in to track in your account →');
      a.href = 'account.html?return_to=' + encodeURIComponent('contact.html?type=' + (form.elements.type?.value || 'b2b'));
      a.addEventListener('click', saveDraft);
      note.append(a);
      form.querySelector('[type=submit]').innerHTML = 'Send enquiry <span>→</span>';
    }
  });

  function payload() {
    return {
      type: form.elements.type.value,
      name: form.elements.name.value,
      email: form.elements.email.value,
      company: form.elements.company.value,
      phone: form.elements.phone.value,
      interest: form.elements.interest.value,
      volume: form.elements.volume.value,
      message: form.elements.message.value,
      website: form.elements.website?.value || '',
      consent: form.elements.consent.checked
    };
  }

  form?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('[type=submit]');
    const status = $('#enquiry-status');
    button.disabled = true;
    status.textContent = 'Sending your enquiry…';
    try {
      const result = await api('/api/enquiries', { method: 'POST', body: JSON.stringify(payload()) });
      status.replaceChildren(
        node('strong', '', 'Your enquiry has been received.'),
        node('span', '', ' Reference: ' + (result.id || '').slice(0, 8) + '. ')
      );
      if (user) {
        const link = node('a', 'underlined', 'Track it in My account →');
        link.href = 'account.html';
        status.append(link);
      } else {
        status.append(node('span', '', 'Our team will get back to you shortly.'));
      }
      try {
        sessionStorage.removeItem('pulpoffe-enquiry-draft');
        sessionStorage.removeItem('pulpoffe-enquiry-selection');
      } catch {}
      form.reset();
      form.elements.type.value = 'b2b';
      setType('b2b');
      if (user) {
        form.elements.name.value = user.name || '';
        form.elements.email.value = user.email;
      }
    } catch (err) {
      status.textContent = err.message;
      if (err.status === 401) {
        saveDraft();
        const reLink = node('a', 'underlined', 'Please sign in to complete your enquiry →');
        reLink.href = 'account.html?return_to=contact.html';
        status.replaceChildren(reLink);
      }
    } finally {
      button.disabled = false;
    }
  });

  api('/api/contact-settings').then(data => {
    if (!data.published) return;
    const details = $('#contact-details');
    if (!details) return;
    details.replaceChildren(node('h2', '', 'Let’s keep in touch.'));
    if (data.email) {
      const a = node('a', '', data.email);
      a.href = 'mailto:' + data.email;
      details.append(a);
    }
    if (data.phone) {
      const a = node('a', '', data.phone);
      a.href = 'tel:' + data.phone.replace(/[^+\d]/g, '');
      details.append(a);
    }
    if (data.address) details.append(node('p', '', data.address));
  }).catch(() => {});
}

// ── Customer Account Page Logic ──
if (isAccount) {
  function renderDashboard(user) {
    const authCard = $('#account-auth');
    const content = $('#account-content');
    const page = $('.account-page');
    const heading = $('.portal-heading');

    if (authCard) authCard.hidden = true;
    if (content) content.hidden = false;
    if (page) page.classList.add('logged-in');
    if (heading) heading.style.display = 'none';

    const displayName = user.name || user.email.split('@')[0];
    const initials = displayName.split(/\s+/).filter(Boolean).map(w => w[0]).join('').substring(0, 2).toUpperCase() || 'P';
    text($('#user-avatar-badge'), initials);
    text($('#account-name'), displayName);
    text($('#account-email'), user.email);
    const adminEntry = $('#admin-entry');
    if (adminEntry) {
      const isAdminUser = user.role === 'admin';
      adminEntry.hidden = !isAdminUser;
      adminEntry.style.display = isAdminUser ? '' : 'none';
    }
    try {
      localStorage.setItem('pulpoffe_user', JSON.stringify(user));
      window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed'));
    } catch {}

    // Render Enquiries
    const host = $('#customer-requests');
    if (host) {
      host.textContent = 'Loading your enquiries…';
      api('/api/enquiries').then(data => {
        host.replaceChildren();
        if (!data.enquiries?.length) {
          host.append(node('p', 'empty-state', 'Your next coffee conversation starts here. You haven’t sent an enquiry yet.'));
        } else {
          data.enquiries.forEach(r => host.append(requestCard(r)));
        }
      }).catch(e => {
        host.textContent = e.message;
      });
    }

    // Render Recent Orders (DB API + localStorage fallback)
    const ordersHost = $('#customer-orders');
    if (ordersHost) {
      ordersHost.textContent = 'Loading your orders…';
      (async () => {
        let merged = [];
        const seen = new Set();
        try {
          const apiData = await api('/api/orders');
          for (const o of (apiData.orders || [])) {
            seen.add(o.orderId);
            merged.push(o);
          }
        } catch {}
        try {
          const localOrders = JSON.parse(localStorage.getItem('pulpoffe_orders_v1') || '[]');
          for (const o of localOrders) {
            const matchesUser = !o.customer?.email || o.customer.email.toLowerCase() === user.email.toLowerCase();
            if (matchesUser && !seen.has(o.orderId)) {
              seen.add(o.orderId);
              merged.push(o);
            }
          }
        } catch {}
        ordersHost.replaceChildren();
        if (!merged.length) {
          ordersHost.append(node('p', 'empty-state', 'No orders placed yet. Add your favourite coffees from the shop to order online.'));
        } else {
          merged.forEach(o => ordersHost.append(orderCard(o, false)));
        }
      })();
    }
  }

  // Setup login / register tabs
  let authMode = 'login';
  const nameField = $('#auth-name-field');
  const authTitle = $('#auth-title');
  const authDesc = $('#auth-desc');
  const submitBtn = $('#auth-submit');
  const authFeedback = $('#auth-feedback');

  const emailDivider = $('#auth-email-divider');
  const regNameInput = $('#reg-name');
  const regPassInput = $('#reg-pass');

  document.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      authMode = btn.dataset.authMode;
      document.querySelectorAll('.auth-tab-btn').forEach(b => {
        const active = b === btn;
        b.setAttribute('aria-pressed', String(active));
        b.classList.toggle('is-active', active);
        if (active) {
          b.classList.remove('outline');
          b.classList.add('gold');
        } else {
          b.classList.remove('gold');
          b.classList.add('outline');
        }
      });
      if (authMode === 'register') {
        if (nameField) {
          nameField.hidden = false;
          nameField.style.display = '';
        }
        if (regNameInput) regNameInput.required = true;
        if (regPassInput) regPassInput.setAttribute('autocomplete', 'new-password');
        if (emailDivider) emailDivider.textContent = 'OR CREATE ACCOUNT WITH EMAIL';
        if (authTitle) authTitle.textContent = 'Create an account';
        if (authDesc) authDesc.textContent = 'Sign up to submit enquiries and view your blend history.';
        if (submitBtn) {
          const span = submitBtn.querySelector('span');
          if (span) span.textContent = 'Create Account';
          else submitBtn.textContent = 'Create Account →';
        }
      } else {
        if (nameField) {
          nameField.hidden = true;
          nameField.style.display = 'none';
        }
        if (regNameInput) regNameInput.required = false;
        if (regPassInput) regPassInput.setAttribute('autocomplete', 'current-password');
        if (emailDivider) emailDivider.textContent = 'OR SIGN IN WITH EMAIL';
        if (authTitle) authTitle.textContent = 'Sign in to Pulpoffe';
        if (authDesc) authDesc.textContent = 'Access your coffee enquiries and blend preferences.';
        if (submitBtn) {
          const span = submitBtn.querySelector('span');
          if (span) span.textContent = 'Sign In';
          else submitBtn.textContent = 'Sign In →';
        }
      }
      if (authFeedback) authFeedback.textContent = '';
    });
  });

  // Auto-open Create Account tab when navigated with ?mode=register
  try {
    const modeParam = new URLSearchParams(location.search).get('mode');
    if (modeParam === 'register') {
      document.querySelector('.auth-tab-btn[data-auth-mode="register"]')?.click();
    }
  } catch {}

  const demoFillBtn = $('#demo-fill-btn');
  if (demoFillBtn) {
    demoFillBtn.addEventListener('click', () => {
      const form = $('#auth-form');
      if (form) {
        if (form.elements.email) form.elements.email.value = 'customer@pulpoffe.com';
        if (form.elements.password) form.elements.password.value = 'Password123!';
        if (authFeedback) {
          authFeedback.style.color = 'var(--honey)';
          authFeedback.textContent = 'Demo credentials filled. Ready to sign in!';
        }
      }
    });
  }

  const authForm = $('#auth-form');
  if (authForm) {
    authForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (authFeedback) {
        authFeedback.style.color = 'var(--accent)';
        authFeedback.textContent = authMode === 'register' ? 'Creating account…' : 'Signing in…';
      }
      if (submitBtn) submitBtn.disabled = true;

      const email = authForm.elements.email.value.trim();
      const password = authForm.elements.password.value;
      const name = authForm.elements.name ? authForm.elements.name.value.trim() : '';

      try {
        let res;
        if (authMode === 'register') {
          res = await api('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
          });
        } else {
          res = await api('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
          });
        }
        if (res.token) setToken(res.token);
        if (res.user) {
          try {
            localStorage.setItem('pulpoffe_user', JSON.stringify(res.user));
            window.dispatchEvent(new CustomEvent('pulpoffe:auth-changed'));
          } catch {}
        }
        if (authFeedback) {
          authFeedback.style.color = '#2E7D32';
          authFeedback.textContent = 'Signed in successfully! Loading your atelier account…';
        }
        setTimeout(() => {
          if (res.user) renderDashboard(res.user);
          const params = new URLSearchParams(location.search);
          const returnTo = params.get('return_to');
          if (returnTo) location.href = decodeURIComponent(returnTo);
        }, 300);
      } catch (err) {
        if (authFeedback) {
          authFeedback.style.color = '#b93829';
          authFeedback.textContent = err.message || 'Unable to sign in. Please check your credentials.';
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // Sign out button
  const signoutBtn = $('#signout-btn');
  if (signoutBtn) {
    signoutBtn.addEventListener('click', async () => {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
      setToken('');
      try { localStorage.removeItem('pulpoffe_user'); } catch {}
      location.reload();
    });
  }

  identity.then(state => {
    if (state.user) {
      renderDashboard(state.user);
    } else {
      if ($('#account-auth')) $('#account-auth').hidden = false;
      if ($('#account-content')) $('#account-content').hidden = true;
      if ($('.account-page')) $('.account-page').classList.remove('logged-in');
      if ($('.portal-heading')) $('.portal-heading').style.display = '';
    }
  });
}

// ── Admin Workspace Logic ──
if (isAdmin) {
  let requests = [];
  let orders = [];
  let products = [];
  let collections = [
    { id: 'gold', label: 'Gold (Flavoured)' },
    { id: 'silver', label: 'Silver (Filter & Pure)' },
    { id: 'diamond', label: 'Diamond (Single-Estate)' }
  ];
  let paymentEvents = [];
  let orderSummary = { totalOrders: 0, totalRevenue: 0, paidCount: 0, createdCount: 0, failedCount: 0, pendingFulfillmentCount: 0, avgOrderValue: 0, topProducts: [] };
  let activeTab = 'orders';

  function syncCollectionSelects() {
    const filterSel = $('#admin-product-filter');
    if (filterSel) {
      const prev = filterSel.value || 'all';
      filterSel.replaceChildren();
      const allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'All Collections';
      filterSel.append(allOpt);
      for (const c of collections) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label;
        filterSel.append(opt);
      }
      filterSel.value = collections.some(c => c.id === prev) ? prev : 'all';
    }
    const groupSel = $('#prod-group');
    if (groupSel) {
      const prevG = groupSel.value;
      groupSel.replaceChildren();
      for (const c of collections) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label;
        groupSel.append(opt);
      }
      if (collections.some(c => c.id === prevG)) groupSel.value = prevG;
    }
  }

  function renderCollectionsPanel() {
    const host = $('#admin-collections-list');
    if (!host) return;
    host.replaceChildren();
    collections.forEach((col, idx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px';

      const idTag = document.createElement('code');
      idTag.style.cssText = 'font-size:0.75rem;background:var(--alt);padding:3px 8px;border-radius:6px;color:var(--muted);min-width:84px;text-align:center';
      idTag.textContent = col.id;

      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.value = col.label;
      labelInput.maxLength = 60;
      labelInput.placeholder = 'Collection display name';
      labelInput.style.cssText = 'flex:1;min-width:190px;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:6px;font:inherit;font-size:0.86rem';
      labelInput.addEventListener('input', () => {
        collections[idx].label = labelInput.value;
      });

      row.append(idTag, labelInput);

      if (collections.length > 1) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'btn s';
        rmBtn.style.cssText = 'min-height:30px;padding:0 10px;font-size:0.76rem;color:#c0392b;border-color:rgba(192,57,43,0.35)';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', () => {
          const inUse = products.some(p => p.group === col.id);
          if (inUse && !confirm(`"${col.label}" still has coffees assigned. Confirm removing this collection tab?`)) return;
          collections.splice(idx, 1);
          renderCollectionsPanel();
        });
        row.append(rmBtn);
      }
      host.append(row);
    });
  }

  function updateDiscountPreview() {
    const prev = $('#prod-discount-preview');
    if (!prev) return;
    const base = Number($('#prod-price')?.value);
    const dp = Number($('#prod-discount')?.value);
    if (Number.isFinite(base) && base > 0 && Number.isFinite(dp) && dp > 0 && dp <= 90) {
      const sale = Math.max(1, Math.round(base * (100 - dp) / 100));
      prev.textContent = `Discount preview (100g): ₹${base} crossed out → ₹${sale} (${Math.round(dp)}% OFF badge on image)`;
    } else {
      prev.textContent = '';
    }
  }

  function updateKPIs() {
    if ($('#kpi-revenue')) $('#kpi-revenue').textContent = '₹' + Number(orderSummary.totalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
    if ($('#kpi-paid-orders')) $('#kpi-paid-orders').textContent = String(orderSummary.paidCount || 0);
    if ($('#kpi-pending-fulfill')) $('#kpi-pending-fulfill').textContent = String(orderSummary.pendingFulfillmentCount || 0);
    if ($('#kpi-open-enquiries')) $('#kpi-open-enquiries').textContent = String(requests.filter(r => r.status === 'new').length);
    if ($('#kpi-products-count')) $('#kpi-products-count').textContent = String(products.length);
  }

  let formImages = [];

  function renderFormImagesGallery() {
    const gallery = $('#prod-images-gallery');
    if (!gallery) return;
    gallery.replaceChildren();
    if (!formImages.length) {
      const empty = document.createElement('span');
      empty.style.cssText = 'font-size:0.8rem;color:var(--muted)';
      empty.textContent = 'No photos yet. Upload one or more photos below.';
      gallery.append(empty);
      return;
    }
    formImages.forEach((src, idx) => {
      const item = document.createElement('div');
      item.style.cssText = 'position:relative;width:82px;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--alt);display:flex;flex-direction:column;align-items:center;gap:4px';

      const img = document.createElement('img');
      img.src = src;
      img.alt = 'Photo ' + (idx + 1);
      img.style.cssText = 'width:68px;height:68px;object-fit:contain;border-radius:4px;background:#fff';

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;font-size:0.68rem';
      if (idx === 0) {
        const badge = document.createElement('span');
        badge.textContent = 'Primary';
        badge.style.cssText = 'background:var(--ink);color:#fff;padding:1px 5px;border-radius:4px;font-weight:600';
        row.append(badge);
      } else {
        const mkPrimary = document.createElement('button');
        mkPrimary.type = 'button';
        mkPrimary.textContent = '↑ 1st';
        mkPrimary.title = 'Make Primary Photo';
        mkPrimary.style.cssText = 'background:none;border:none;color:var(--accent);cursor:pointer;padding:0;font-size:0.68rem;font-weight:600';
        mkPrimary.addEventListener('click', () => {
          const picked = formImages.splice(idx, 1)[0];
          formImages.unshift(picked);
          renderFormImagesGallery();
        });
        row.append(mkPrimary);
      }
      const rem = document.createElement('button');
      rem.type = 'button';
      rem.textContent = '✕';
      rem.title = 'Remove photo';
      rem.style.cssText = 'background:none;border:none;color:#c0392b;cursor:pointer;padding:0 2px;font-weight:700;font-size:0.78rem';
      rem.addEventListener('click', () => {
        formImages.splice(idx, 1);
        renderFormImagesGallery();
      });
      row.append(rem);

      item.append(img, row);
      gallery.append(item);
    });
  }

  function openProductForm(p = null) {
    const form = $('#admin-product-form');
    if (!form) return;
    form.hidden = false;
    const base = p && Array.isArray(window.OFFICIAL_PRODUCTS)
      ? window.OFFICIAL_PRODUCTS.find(x => x.id === p.id)
      : null;
    const m = p ? { ...(base || {}), ...p } : null;
    const basePrice = m && m.price != null ? Number(m.price) : '';
    const prices = m?.prices || {};

    syncCollectionSelects();
    $('#admin-product-form-title').textContent = m ? `Edit Coffee: ${m.name}` : 'Add New Coffee';
    $('#prod-edit-id').value = m ? m.id : '';
    $('#prod-name').value = m ? m.name : '';
    $('#prod-group').value = m && collections.some(c => c.id === m.group) ? m.group : (collections[0]?.id || 'gold');
    $('#prod-range').value = m ? (m.range || '') : '';
    $('#prod-processing').value = m ? (m.processing || '') : '';
    $('#prod-pack').value = m ? (m.pack || '100g pouch') : '100g pouch';
    $('#prod-origin').value = m ? (m.origin || 'Kodagu, Karnataka') : 'Kodagu, Karnataka';
    $('#prod-rating').value = m && m.rating != null ? m.rating : '4.8';
    $('#prod-tax-note').value = m ? (m.taxNote || '') : '';

    $('#prod-price').value = basePrice !== '' ? basePrice : '';
    $('#prod-price-200').value = prices['200g'] != null ? prices['200g'] : '';
    $('#prod-price-250').value = prices['250g'] != null ? prices['250g'] : '';
    $('#prod-price-500').value = prices['500g'] != null ? prices['500g'] : '';
    if ($('#prod-discount')) $('#prod-discount').value = m && m.discountPercent ? m.discountPercent : '';
    updateDiscountPreview();

    $('#prod-note').value = m ? (m.note || '') : '';
    $('#prod-description').value = m ? (m.description || m.note || '') : '';
    $('#prod-flavors').value = m && Array.isArray(m.flavorNotes) ? m.flavorNotes.join(', ') : '';

    $('#prod-acidity').value = m && m.acidity != null ? m.acidity : '60';
    $('#prod-body').value = m && m.body != null ? m.body : '75';
    $('#prod-aroma').value = m && m.aroma != null ? m.aroma : '85';
    $('#prod-sweetness').value = m && m.sweetness != null ? m.sweetness : '75';

    $('#prod-water-temp').value = m ? (m.waterTemp || '90°C') : '90°C';
    $('#prod-ratio').value = m ? (m.ratio || '1.5 tsp / 150ml') : '1.5 tsp / 150ml';
    $('#prod-steep-time').value = m ? (m.steepTime || 'Instant dissolution') : 'Instant dissolution';
    $('#prod-serving').value = m ? (m.servingSuggestion || '') : '';

    if ($('#prod-out-of-stock')) $('#prod-out-of-stock').checked = Boolean(m?.outOfStock);
    if ($('#prod-visible')) $('#prod-visible').checked = m ? (m.visible !== false) : true;
    if ($('#prod-featured')) $('#prod-featured').checked = Boolean(m?.featured);

    const existingImgs = Array.isArray(m?.images) && m.images.length
      ? [...m.images]
      : (m?.image ? [m.image] : ['media/products/gold-caramel.webp']);
    formImages = existingImgs.slice(0, 6);
    renderFormImagesGallery();
    $('#prod-image').value = '';
    if ($('#prod-image-file')) $('#prod-image-file').value = '';
    if ($('#prod-image-meta')) {
      $('#prod-image-meta').textContent = m
        ? `${formImages.length} photo(s) loaded — upload more or remove any above`
        : 'Default packshot added — upload additional photos for auto-slide';
    }
    if ($('#prod-form-status')) $('#prod-form-status').textContent = '';
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderProductsTable(items) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'overflow-x:auto;border:1px solid var(--line);border-radius:10px;background:#fff';
    const table = document.createElement('table');
    table.style.cssText = 'width:100%;border-collapse:collapse;font-size:0.88rem;text-align:left';
    table.innerHTML = `
      <thead>
        <tr style="background:var(--alt);border-bottom:1px solid var(--line);color:var(--muted);font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em">
          <th style="padding:12px 14px">Coffee</th>
          <th style="padding:12px 10px">Collection</th>
          <th style="padding:12px 10px">Pack</th>
          <th style="padding:12px 10px">Pricing</th>
          <th style="padding:12px 10px">Status</th>
          <th style="padding:12px 14px;text-align:right">Actions</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    for (const p of items) {
      const tr = document.createElement('tr');
      tr.style.cssText = 'border-bottom:1px solid var(--line)';
      const tdCoffee = document.createElement('td');
      tdCoffee.style.cssText = 'padding:10px 14px';
      tdCoffee.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px">
          <img src="${p.image || 'media/products/gold-caramel.webp'}" alt="${p.name}" style="width:46px;height:46px;object-fit:contain;border-radius:6px;background:var(--alt);border:1px solid var(--line);padding:3px;flex-shrink:0">
          <div style="min-width:160px">
            <strong style="display:block;color:var(--ink);font-size:0.92rem">${p.name}</strong>
            <span style="font-size:0.76rem;color:var(--muted);display:block;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.note || ''}</span>
          </div>
        </div>
      `;

      const tdCol = document.createElement('td');
      tdCol.style.cssText = 'padding:10px';
      const colLabel = collections.find(c => c.id === p.group)?.label || (p.group || 'gold');
      tdCol.innerHTML = `<span style="display:inline-block;padding:3px 9px;border-radius:12px;background:var(--alt);color:var(--ink);font-size:0.74rem;font-weight:600">${colLabel}</span>`;

      const tdPack = document.createElement('td');
      tdPack.style.cssText = 'padding:10px;color:var(--muted);white-space:nowrap';
      tdPack.textContent = p.pack || '100g pouch';

      const tdPrice = document.createElement('td');
      tdPrice.style.cssText = 'padding:10px;font-weight:700;color:var(--ink);white-space:nowrap';
      const dp = Number(p.discountPercent);
      const mrp = Number(p.price);
      if (p.price != null && Number.isFinite(dp) && dp > 0 && dp < 100) {
        const sale = Math.max(1, Math.round(mrp * (100 - dp) / 100));
        tdPrice.innerHTML = `<span>₹${sale}</span> <s style="color:var(--muted);font-weight:400;font-size:0.78rem">₹${mrp}</s> <span style="display:inline-block;padding:1px 6px;border-radius:10px;background:#fef2f2;color:#b91c1c;font-size:0.68rem;font-weight:700">${Math.round(dp)}% OFF</span>`;
      } else {
        const p500 = p.prices?.['500g'];
        tdPrice.textContent = p.price != null ? ('₹' + mrp.toFixed(0) + (p500 ? ` – ₹${Math.round(p500)}` : '')) : 'Enquiry';
      }

      const tdStatus = document.createElement('td');
      tdStatus.style.cssText = 'padding:10px;white-space:nowrap';
      const isVisible = p.visible !== false;
      const isOOS = Boolean(p.outOfStock);
      const statusBadge = document.createElement('span');
      statusBadge.style.cssText = `display:inline-block;padding:2px 8px;border-radius:12px;font-size:0.72rem;font-weight:600;margin-right:8px;background:${isOOS ? '#fef3c7' : (isVisible ? '#eef6ec' : '#fbeae9')};color:${isOOS ? '#92400e' : (isVisible ? '#2e7d32' : '#c0392b')}`;
      statusBadge.textContent = isOOS ? 'Out of Stock' : (isVisible ? 'Live' : 'Hidden');

      const oosToggleWrap = document.createElement('label');
      oosToggleWrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;font-size:0.74rem;color:var(--muted);cursor:pointer';
      const oosChk = document.createElement('input');
      oosChk.type = 'checkbox';
      oosChk.checked = isOOS;
      oosChk.style.cssText = 'width:14px;height:14px;accent-color:#b91c1c;cursor:pointer';
      oosChk.addEventListener('change', async () => {
        oosChk.disabled = true;
        const base = Array.isArray(window.OFFICIAL_PRODUCTS) ? window.OFFICIAL_PRODUCTS.find(x => x.id === p.id) : null;
        const merged = { ...(base || {}), ...p, outOfStock: oosChk.checked };
        try {
          await api('/api/admin/products/' + encodeURIComponent(p.id), { method: 'PUT', body: JSON.stringify(merged) });
          p.outOfStock = oosChk.checked;
          render();
        } catch (err) {
          alert(err.message || 'Could not update stock status');
          oosChk.checked = isOOS;
          oosChk.disabled = false;
        }
      });
      const oosTxt = document.createElement('span');
      oosTxt.textContent = 'OOS';
      oosChk.title = 'Toggle Out of Stock';
      oosToggleWrap.append(oosChk, oosTxt);
      tdStatus.append(statusBadge, oosToggleWrap);

      const tdAct = document.createElement('td');
      tdAct.style.cssText = 'padding:10px 14px;text-align:right;white-space:nowrap';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn s';
      editBtn.style.cssText = 'min-height:30px;padding:0 12px;font-size:0.78rem;margin-right:6px';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openProductForm(p));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn s';
      delBtn.style.cssText = 'min-height:30px;padding:0 12px;font-size:0.78rem;color:#c0392b;border-color:rgba(192,57,43,0.35)';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        if (!confirm(`Delete "${p.name}" from the catalog?`)) return;
        delBtn.disabled = true;
        delBtn.textContent = '…';
        try {
          await api('/api/admin/products/' + encodeURIComponent(p.id), { method: 'DELETE' });
          products = products.filter(x => x.id !== p.id);
          render();
        } catch (err) {
          alert(err.message || 'Delete failed');
          delBtn.disabled = false;
          delBtn.textContent = 'Delete';
        }
      });

      tdAct.append(editBtn, delBtn);
      tr.append(tdCoffee, tdCol, tdPack, tdPrice, tdStatus, tdAct);
      tbody.append(tr);
    }
    wrap.append(table);
    return wrap;
  }

  function productAdminCard(p) {
    const card = node('article', 'request-card');
    const top = node('div', 'request-top');
    const left = document.createElement('div');
    left.style.cssText = 'display:flex;align-items:center;gap:12px';
    const thumb = document.createElement('img');
    thumb.src = p.image || 'media/products/gold-caramel.webp';
    thumb.alt = p.name;
    thumb.style.cssText = 'width:48px;height:48px;object-fit:contain;border-radius:6px;background:var(--alt);border:1px solid var(--line);padding:3px;flex-shrink:0';
    const heading = node('div');
    heading.append(
      node('p', 'eyebrow', String(p.group || 'gold').toUpperCase() + ' · ' + (p.pack || '100g pouch')),
      node('h3', '', p.name)
    );
    left.append(thumb, heading);
    const priceTag = node('span', 'request-status', p.price != null ? '₹' + Number(p.price).toFixed(0) : 'Enquiry');
    priceTag.style.background = '#263720';
    priceTag.style.color = '#a3c28b';
    top.append(left, priceTag);
    card.append(top);
    card.append(node('p', 'request-person', p.note || ''));

    const actions = node('div', 'admin-controls');
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn s';
    editBtn.style.cssText = 'min-height:32px;padding:0 12px;font-size:0.8rem';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openProductForm(p));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn s';
    delBtn.style.cssText = 'min-height:32px;padding:0 12px;font-size:0.8rem;color:#c0392b;border-color:rgba(192,57,43,0.35)';
    delBtn.textContent = 'Delete';
    const statusSpan = node('span', 'status-feedback');
    delBtn.addEventListener('click', async () => {
      if (!confirm(`Delete "${p.name}" from the catalog?`)) return;
      delBtn.disabled = true;
      statusSpan.textContent = 'Deleting…';
      try {
        await api('/api/admin/products/' + encodeURIComponent(p.id), { method: 'DELETE' });
        products = products.filter(x => x.id !== p.id);
        render();
      } catch (err) {
        statusSpan.textContent = err.message || 'Delete failed';
        delBtn.disabled = false;
      }
    });
    actions.append(editBtn, delBtn, statusSpan);
    card.append(actions);
    return card;
  }

  function render() {
    updateKPIs();
    const host = $('#admin-inbox-list') || $('#admin-requests');
    if (!host) return;
    host.replaceChildren();
    if ($('#admin-add-product-btn')) $('#admin-add-product-btn').hidden = activeTab !== 'products';
    if ($('#admin-manage-collections-btn')) $('#admin-manage-collections-btn').hidden = activeTab !== 'products';
    if ($('#admin-shop-copy-btn')) $('#admin-shop-copy-btn').hidden = activeTab !== 'products';
    if ($('#admin-order-filter')) $('#admin-order-filter').hidden = activeTab !== 'orders';
    if ($('#request-filter')) $('#request-filter').hidden = activeTab !== 'inbox';
    if ($('#admin-product-filter')) $('#admin-product-filter').hidden = activeTab !== 'products';
    if (activeTab !== 'products' && $('#admin-product-form')) $('#admin-product-form').hidden = true;
    if (activeTab !== 'products' && $('#admin-collections-panel')) $('#admin-collections-panel').hidden = true;

    if (activeTab === 'orders') {
      if ($('#admin-section-heading')) $('#admin-section-heading').textContent = 'Customer Orders & Receipts';
      const ordFilter = $('#admin-order-filter')?.value || 'all';
      const filteredOrders = orders.filter(o => ordFilter === 'all' || o.status === ordFilter);
      if ($('#admin-item-count')) $('#admin-item-count').textContent = filteredOrders.length + ' order' + (filteredOrders.length === 1 ? '' : 's');
      if (!filteredOrders.length) host.append(node('p', 'empty-state', 'No orders match this filter.'));
      else filteredOrders.forEach(o => host.append(orderCard(o, true, () => {
        orderSummary.pendingFulfillmentCount = orders.filter(
          x => x.status === 'paid' && ['pending', 'packed'].includes(String(x.fulfillmentStatus || 'pending').toLowerCase())
        ).length;
        updateKPIs();
      })));
      return;
    }

    if (activeTab === 'products') {
      host.style.gridTemplateColumns = '1fr';
      if ($('#admin-section-heading')) $('#admin-section-heading').textContent = 'Coffee Catalog Management';
      const prodFilter = $('#admin-product-filter')?.value || 'all';
      const filteredProds = products.filter(p => prodFilter === 'all' || p.group === prodFilter);
      if ($('#admin-item-count')) $('#admin-item-count').textContent = filteredProds.length + ' product' + (filteredProds.length === 1 ? '' : 's');
      if (!filteredProds.length) host.append(node('p', 'empty-state', 'No products in this collection. Click "+ Add Coffee" to add one.'));
      else host.append(renderProductsTable(filteredProds));
      return;
    }
    host.style.gridTemplateColumns = '1fr 1fr';

    if (activeTab === 'performance') {
      if ($('#admin-section-heading')) $('#admin-section-heading').textContent = 'Business Performance & Payment Audit';
      if ($('#admin-item-count')) $('#admin-item-count').textContent = paymentEvents.length + ' payment event' + (paymentEvents.length === 1 ? '' : 's');

      const summaryCard = node('article', 'request-card');
      summaryCard.append(
        node('p', 'eyebrow', 'ORDER FUNNEL & CONVERSION'),
        node('h3', '', `Avg Order Value: ₹${Number(orderSummary.avgOrderValue || 0).toFixed(2)}`)
      );
      summaryCard.append(
        node('p', 'request-person', `Total Attempts: ${orderSummary.totalOrders} · Paid: ${orderSummary.paidCount} · Pending: ${orderSummary.createdCount} · Failed/Cancelled: ${orderSummary.failedCount}`),
        node('p', 'request-contact', 'Top-Selling Coffees: ' + ((orderSummary.topProducts || []).map(t => `${t.name} (${t.qty}× · ₹${t.revenue})`).join(' · ') || 'No paid orders yet'))
      );
      host.append(summaryCard);

      const eventsCard = node('article', 'request-card');
      eventsCard.append(
        node('p', 'eyebrow', 'RECENT RAZORPAY CALLBACK & WEBHOOK EVENTS'),
        node('h3', '', `${paymentEvents.length} Recorded Events`)
      );
      if (!paymentEvents.length) {
        eventsCard.append(node('p', 'request-contact', 'No callback or webhook events recorded yet.'));
      } else {
        for (const ev of paymentEvents.slice(0, 8)) {
          eventsCard.append(node('p', 'request-meta', `${ev.event_type} (${ev.source}) · Order: ${ev.order_id || '-'} · ${date(ev.processed_at)}`));
        }
      }
      host.append(eventsCard);
      return;
    }

    if ($('#admin-section-heading')) $('#admin-section-heading').textContent = 'B2B Enquiries';
    const filter = $('#request-filter');
    const selected = filter ? filter.value : 'all';
    const list = requests.filter(r => selected === 'all' || r.status === selected);
    if ($('#admin-item-count')) $('#admin-item-count').textContent = list.length + ' request' + (list.length === 1 ? '' : 's');
    if ($('#inbox-count')) $('#inbox-count').textContent = list.length + ' request' + (list.length === 1 ? '' : 's');
    if (!list.length) host.append(node('p', 'empty-state', 'No enquiries in this view.'));
    else list.forEach(r => host.append(requestCard(r, true)));
  }

  async function refresh() {
    const host = $('#admin-inbox-list') || $('#admin-requests');
    if (!host) return;
    host.textContent = 'Loading…';
    try {
      const [ordRes, enqRes, prodRes, colRes] = await Promise.all([
        api('/api/admin/orders').catch(() => ({ orders: [], paymentEvents: [], summary: {} })),
        api('/api/admin/enquiries').catch(() => ({ enquiries: [] })),
        api('/api/products').catch(() => ({ products: [] })),
        api('/api/collections').catch(() => ({ collections: null }))
      ]);
      orders = ordRes.orders || [];
      paymentEvents = ordRes.paymentEvents || [];
      if (ordRes.summary) orderSummary = { ...orderSummary, ...ordRes.summary };
      requests = enqRes.enquiries || [];
      products = prodRes.products || [];
      if (Array.isArray(colRes?.collections) && colRes.collections.length) {
        collections = colRes.collections;
      }
      syncCollectionSelects();
      render();
    } catch (e) {
      host.textContent = e.message;
    }
  }

  async function initAdminWorkspace(user) {
    if ($('#admin-auth')) $('#admin-auth').hidden = true;
    if ($('#admin-content')) $('#admin-content').hidden = false;
    if ($('#admin-dashboard')) $('#admin-dashboard').hidden = false;
    if ($('#admin-signout-btn')) $('#admin-signout-btn').hidden = false;
    if ($('#admin-user')) $('#admin-user').textContent = 'Signed in as ' + user.email;
    await refresh();
    try {
      const settings = await api('/api/admin/contact-settings');
      const form = $('#contact-settings-form');
      if (form) {
        for (const name of ['email', 'phone', 'address']) form.elements[name].value = settings[name] || '';
        form.elements.published.checked = !!settings.published;
      }
    } catch (e) {
      if ($('#settings-status')) $('#settings-status').textContent = e.message;
    }
    try {
      const sc = await api('/api/site-content');
      const scForm = $('#site-content-form');
      if (scForm) {
        for (const key of [
          'headline', 'intro', 'storyTitle', 'story',
          'instagram', 'facebook', 'linkedin', 'youtube',
          'shopBackText', 'shopGstLabel', 'shopFilterAll', 'shopFilterGold',
          'shopFilterSilver', 'shopFilterDiamond', 'shopSearchLabel',
          'shopSearchPlaceholder', 'shopCollectionNote'
        ]) {
          if (scForm.elements[key]) scForm.elements[key].value = sc[key] || '';
        }
      }
    } catch {}
    try {
      const cfg = await api('/api/admin/store-config');
      const cfgForm = $('#store-config-form');
      if (cfgForm) {
        if (cfgForm.elements.freeShippingThreshold) cfgForm.elements.freeShippingThreshold.value = cfg.freeShippingThreshold ?? 1000;
        if (cfgForm.elements.shippingFee) cfgForm.elements.shippingFee.value = cfg.shippingFee ?? 60;
        if (cfgForm.elements.supportNote) cfgForm.elements.supportNote.value = cfg.supportNote || '';
      }
      const badge = $('#rzp-mode-badge');
      if (badge) {
        const modeLabel = cfg.razorpayMode === 'live' ? 'LIVE MODE' : (cfg.razorpayMode === 'test' ? 'TEST MODE' : 'DEMO SANDBOX');
        badge.textContent = `Razorpay: ${modeLabel} (${cfg.razorpayKeyId || ''})`;
        badge.style.background = cfg.razorpayMode === 'live' ? '#263720' : '#3b2e16';
        badge.style.color = cfg.razorpayMode === 'live' ? '#a3c28b' : '#f5d598';
      }
      if ($('#webhook-url-preview')) {
        $('#webhook-url-preview').textContent = location.origin + '/api/webhooks/razorpay';
      }
    } catch {}
  }

  const adminLoginForm = $('#admin-login-form');
  const adminFeedback = $('#admin-auth-feedback') || $('#admin-error');
  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (adminFeedback) adminFeedback.textContent = 'Signing in…';
      const btn = adminLoginForm.querySelector('[type=submit]');
      if (btn) btn.disabled = true;

      const email = adminLoginForm.elements.email.value.trim();
      const password = adminLoginForm.elements.password.value;

      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        if (res.user.role !== 'admin') {
          throw new Error('This account is not authorized as an administrator. Please sign in with an admin email.');
        }
        if (res.token) setToken(res.token);
        await initAdminWorkspace(res.user);
      } catch (err) {
        if (adminFeedback) adminFeedback.textContent = err.message;
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  const adminSignoutBtn = $('#admin-signout-btn');
  if (adminSignoutBtn) {
    adminSignoutBtn.addEventListener('click', async () => {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
      setToken('');
      try { localStorage.removeItem('pulpoffe_user'); } catch {}
      location.reload();
    });
  }

  $('#request-filter')?.addEventListener('change', render);
  $('#admin-order-filter')?.addEventListener('change', render);
  $('#admin-product-filter')?.addEventListener('change', render);
  $('#refresh-inbox')?.addEventListener('click', refresh);

  $('#store-config-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const btn = form.querySelector('[type=submit]');
    const status = $('#store-config-status');
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Saving…';
    try {
      await api('/api/admin/store-config', {
        method: 'PATCH',
        body: JSON.stringify({
          freeShippingThreshold: Number(form.elements.freeShippingThreshold.value),
          shippingFee: Number(form.elements.shippingFee.value),
          supportNote: form.elements.supportNote.value
        })
      });
      if (status) status.textContent = 'Saved! Live cart, checkout & Razorpay totals updated.';
    } catch (err) {
      if (status) status.textContent = err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $('#admin-add-product-btn')?.addEventListener('click', () => {
    if ($('#admin-collections-panel')) $('#admin-collections-panel').hidden = true;
    openProductForm(null);
  });
  $('#admin-manage-collections-btn')?.addEventListener('click', () => {
    const panel = $('#admin-collections-panel');
    if (!panel) return;
    if ($('#admin-product-form')) $('#admin-product-form').hidden = true;
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      if ($('#collections-status')) $('#collections-status').textContent = '';
      renderCollectionsPanel();
    }
  });
  $('#admin-collections-close')?.addEventListener('click', () => {
    if ($('#admin-collections-panel')) $('#admin-collections-panel').hidden = true;
  });
  $('#add-collection-btn')?.addEventListener('click', () => {
    const inp = $('#new-collection-name');
    const label = inp?.value.trim();
    const status = $('#collections-status');
    if (!label) { if (status) status.textContent = 'Enter a collection name first.'; return; }
    let baseId = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 34) || 'collection';
    let cid = baseId;
    let n = 2;
    while (collections.some(c => c.id === cid)) {
      cid = `${baseId}-${n++}`;
    }
    collections.push({ id: cid, label });
    inp.value = '';
    if (status) status.textContent = `Added "${label}" — click Save Collections to publish.`;
    renderCollectionsPanel();
  });
  $('#save-collections-btn')?.addEventListener('click', async () => {
    const btn = $('#save-collections-btn');
    const status = $('#collections-status');
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Saving collections…';
    try {
      const payloadCols = collections.map(c => ({ id: c.id, label: String(c.label || '').trim() }));
      const res = await api('/api/admin/collections', {
        method: 'PUT',
        body: JSON.stringify({ collections: payloadCols })
      });
      if (Array.isArray(res?.collections)) collections = res.collections;
      syncCollectionSelects();
      renderCollectionsPanel();
      render();
      if (status) status.textContent = 'Saved & published to Our Coffees!';
    } catch (err) {
      if (status) status.textContent = err.message || 'Could not save collections.';
    } finally {
      if (btn) btn.disabled = false;
    }
  });
  $('#prod-price')?.addEventListener('input', updateDiscountPreview);
  $('#prod-discount')?.addEventListener('input', updateDiscountPreview);
  $('#admin-shop-copy-btn')?.addEventListener('click', () => {
    document.querySelector('[data-admin-tab="settings"]')?.click();
    $('#sc-shop-back')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#admin-product-cancel')?.addEventListener('click', () => {
    if ($('#admin-product-form')) $('#admin-product-form').hidden = true;
  });

  $('#prod-add-path-btn')?.addEventListener('click', () => {
    const val = $('#prod-image')?.value.trim();
    if (!val) return;
    if (formImages.length >= 6) {
      if ($('#prod-image-meta')) $('#prod-image-meta').textContent = 'Maximum 6 photos per product.';
      return;
    }
    formImages.push(val);
    $('#prod-image').value = '';
    renderFormImagesGallery();
    if ($('#prod-image-meta')) $('#prod-image-meta').textContent = `${formImages.length} photo(s) ready`;
  });

  $('#prod-image-file')?.addEventListener('change', e => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const available = Math.max(0, 6 - formImages.length);
    const batch = files.slice(0, available);
    if (!batch.length) {
      if ($('#prod-image-meta')) $('#prod-image-meta').textContent = 'Maximum 6 photos reached. Remove one to add more.';
      return;
    }
    if ($('#prod-image-meta')) $('#prod-image-meta').textContent = `Compressing ${batch.length} photo(s)…`;
    let done = 0;
    for (const file of batch) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxSide = 480;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          let dataUrl = canvas.toDataURL('image/webp', 0.84);
          if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          formImages.push(dataUrl);
          done++;
          renderFormImagesGallery();
          if (done === batch.length && $('#prod-image-meta')) {
            $('#prod-image-meta').textContent = `${formImages.length} photo(s) ready for auto-slide`;
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  });

  $('#admin-product-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const editId = $('#prod-edit-id')?.value.trim();
    const saveBtn = $('#prod-save-btn');
    const status = $('#prod-form-status');
    if (saveBtn) saveBtn.disabled = true;
    if (status) status.textContent = 'Saving product…';
    try {
      const typedPath = $('#prod-image')?.value.trim();
      if (typedPath && formImages.length < 6 && !formImages.includes(typedPath)) {
        formImages.push(typedPath);
      }
      const basePrice = Number($('#prod-price').value);
      const packPrices = { '100g': basePrice };
      for (const [size, sel] of [['200g', '#prod-price-200'], ['250g', '#prod-price-250'], ['500g', '#prod-price-500']]) {
        const val = $(sel)?.value?.trim();
        if (val) packPrices[size] = Number(val);
      }
      const flavorNotes = ($('#prod-flavors')?.value || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const body = {
        name: $('#prod-name').value.trim(),
        group: $('#prod-group').value,
        pack: $('#prod-pack').value.trim(),
        price: basePrice,
        prices: packPrices,
        note: $('#prod-note').value.trim(),
        description: $('#prod-description')?.value.trim() || '',
        range: $('#prod-range')?.value.trim() || '',
        processing: $('#prod-processing')?.value.trim() || '',
        origin: $('#prod-origin')?.value.trim() || '',
        rating: $('#prod-rating')?.value?.trim() ? Number($('#prod-rating').value) : '',
        taxNote: $('#prod-tax-note')?.value.trim() || '',
        flavorNotes,
        acidity: $('#prod-acidity')?.value?.trim() ? Number($('#prod-acidity').value) : '',
        body: $('#prod-body')?.value?.trim() ? Number($('#prod-body').value) : '',
        aroma: $('#prod-aroma')?.value?.trim() ? Number($('#prod-aroma').value) : '',
        sweetness: $('#prod-sweetness')?.value?.trim() ? Number($('#prod-sweetness').value) : '',
        waterTemp: $('#prod-water-temp')?.value.trim() || '',
        ratio: $('#prod-ratio')?.value.trim() || '',
        steepTime: $('#prod-steep-time')?.value.trim() || '',
        servingSuggestion: $('#prod-serving')?.value.trim() || '',
        visible: $('#prod-visible') ? $('#prod-visible').checked : true,
        outOfStock: $('#prod-out-of-stock') ? $('#prod-out-of-stock').checked : false,
        discountPercent: $('#prod-discount')?.value?.trim() ? Number($('#prod-discount').value) : 0,
        featured: $('#prod-featured') ? $('#prod-featured').checked : false,
        image: formImages[0] || '',
        images: formImages
      };
      if (editId) {
        await api('/api/admin/products/' + encodeURIComponent(editId), { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await api('/api/admin/products', { method: 'POST', body: JSON.stringify(body) });
      }
      if ($('#admin-product-form')) $('#admin-product-form').hidden = true;
      await refresh();
    } catch (err) {
      if (status) status.textContent = err.message || 'Could not save product.';
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  document.querySelectorAll('[data-admin-tab]').forEach(b => b.addEventListener('click', () => {
    activeTab = ['inbox', 'products', 'performance', 'settings'].includes(b.dataset.adminTab) ? b.dataset.adminTab : 'orders';
    const isSettings = activeTab === 'settings';
    if ($('#admin-settings')) $('#admin-settings').hidden = !isSettings;
    if ($('#admin-inbox')) $('#admin-inbox').hidden = isSettings;
    document.querySelectorAll('[data-admin-tab]').forEach(x => {
      const on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
      x.style.background = on ? 'var(--bg)' : 'transparent';
      x.style.color = on ? 'var(--ink)' : 'var(--muted)';
      x.style.fontWeight = on ? '600' : '500';
      x.style.boxShadow = on ? '0 1px 3px rgba(0,0,0,0.06)' : 'none';
    });
    if (!isSettings) render();
  }));

  $('#site-content-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const btn = form.querySelector('[type=submit]');
    const status = $('#site-content-status');
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Saving…';
    try {
      await api('/api/admin/site-content', {
        method: 'PUT',
        body: JSON.stringify({
          headline: form.elements.headline.value,
          intro: form.elements.intro.value,
          storyTitle: form.elements.storyTitle.value,
          story: form.elements.story.value,
          instagram: form.elements.instagram.value,
          facebook: form.elements.facebook?.value || '',
          linkedin: form.elements.linkedin.value,
          youtube: form.elements.youtube?.value || '',
          shopBackText: form.elements.shopBackText?.value || '',
          shopGstLabel: form.elements.shopGstLabel?.value || '',
          shopFilterAll: form.elements.shopFilterAll?.value || '',
          shopFilterGold: form.elements.shopFilterGold?.value || '',
          shopFilterSilver: form.elements.shopFilterSilver?.value || '',
          shopFilterDiamond: form.elements.shopFilterDiamond?.value || '',
          shopSearchLabel: form.elements.shopSearchLabel?.value || '',
          shopSearchPlaceholder: form.elements.shopSearchPlaceholder?.value || '',
          shopCollectionNote: form.elements.shopCollectionNote?.value || ''
        })
      });
      if (status) status.textContent = 'Saved & published to storefront!';
    } catch (err) {
      if (status) status.textContent = err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $('#contact-settings-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const button = form.querySelector('[type=submit]');
    if (button) button.disabled = true;
    if ($('#settings-status')) $('#settings-status').textContent = 'Saving…';
    try {
      await api('/api/admin/contact-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          email: form.elements.email.value,
          phone: form.elements.phone.value,
          address: form.elements.address.value,
          published: form.elements.published.checked
        })
      });
      if ($('#settings-status')) {
        $('#settings-status').textContent = form.elements.published.checked ? 'Saved. These contact details are now published.' : 'Saved as unpublished contact details.';
      }
    } catch (err) {
      if ($('#settings-status')) $('#settings-status').textContent = err.message;
    } finally {
      if (button) button.disabled = false;
    }
  });

  identity.then(state => {
    if (state.user && state.user.role === 'admin') {
      initAdminWorkspace(state.user);
    } else {
      if ($('#admin-auth')) $('#admin-auth').hidden = false;
      if ($('#admin-content')) $('#admin-content').hidden = true;
    }
  });
}
})();
