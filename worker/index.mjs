const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const STATUS_VALUES = new Set(['new', 'contacted', 'quoted', 'closed']);
const MAX_BODY_BYTES = 16384;
const DEFAULT_CONTACT = { email:'hello@pulpoffe.com', phone:'+91 99728 44706', address:'Kodagu, Karnataka, India', published:true };
const DEFAULT_STORE_CONFIG = { freeShippingThreshold: 1000, shippingFee: 60, supportNote: '' };
const CUSTOMER_FIELDS = 'id, type, name, email, company, phone, interest, volume, message, status, created_at AS createdAt, updated_at AS updatedAt';
const ADMIN_FIELDS = `${CUSTOMER_FIELDS}, user_id AS userId, account_email AS accountEmail`;
const DEMO_CUSTOMER_ID = 'user_customer_test';
const DEMO_ADMIN_ID = 'user_admin_test';

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

// Native Web Crypto PBKDF2 Password Hashing (Zero external dependencies)
async function hashPassword(password, salt = crypto.randomUUID()) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: enc.encode(salt),
    iterations: 50000,
    hash: 'SHA-256'
  }, key, 256);
  const hashHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  return `${salt}:${hashHex}`;
}

async function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt] = stored.split(':');
  const computed = await hashPassword(password, salt);
  return computed === stored;
}

function isDisabledDemoUser(env, user) {
  return env.ENABLE_DEMO_ACCOUNTS !== '1' && [DEMO_CUSTOMER_ID, DEMO_ADMIN_ID].includes(user.id);
}

function userRole(env, user) {
  if (user.role === 'managed_admin') return 'admin';
  if (env.ENABLE_DEMO_ACCOUNTS !== '1') return 'customer';
  const localAdmins = String(env.ADMIN_EMAILS || 'admin@pulpoffe.com')
    .split(',').map(email => email.trim().toLowerCase());
  return user.role === 'admin' || localAdmins.includes(user.email.toLowerCase()) ? 'admin' : 'customer';
}

function sessionCookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `pulpoffe_token=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; SameSite=Lax; HttpOnly${secure}`;
}

export async function configureProductionAuth(env) {
  const db = env.DB;
  const adminEmail = (env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
  const adminPassword = env.ADMIN_BOOTSTRAP_PASSWORD || '';
  if ((adminEmail || adminPassword) &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminPassword.length < 16 || adminPassword.length > 100)) {
    throw new Error('Admin bootstrap requires a valid email and a password of 16 to 100 characters.');
  }

  // Preserve IDs referenced by existing orders and enquiries.
  await db.prepare('DELETE FROM sessions WHERE user_id IN (?, ?)').bind(DEMO_CUSTOMER_ID, DEMO_ADMIN_ID).run();
  await db.prepare(`
    UPDATE users SET
      email = id || '-' || lower(hex(randomblob(16))) || '@disabled.invalid',
      password_hash = '', role = 'customer'
    WHERE id IN (?, ?) AND (password_hash <> '' OR role <> 'customer' OR email NOT LIKE '%@disabled.invalid')
  `).bind(DEMO_CUSTOMER_ID, DEMO_ADMIN_ID).run();

  if (!adminEmail) return;
  const existing = await db.prepare('SELECT role, password_hash FROM users WHERE email = ?').bind(adminEmail).first();
  if (existing?.role === 'managed_admin' && await verifyPassword(adminPassword, existing.password_hash)) return;

  // Revocation is atomic with the password and privilege change, including when
  // another server instance is still serving traffic during deployment.
  await db.prepare(`
    CREATE TRIGGER IF NOT EXISTS revoke_sessions_after_admin_change
    AFTER UPDATE OF password_hash, role ON users
    WHEN NEW.role = 'managed_admin' AND (OLD.password_hash <> NEW.password_hash OR OLD.role <> NEW.role)
    BEGIN
      DELETE FROM sessions WHERE user_id = NEW.id;
    END
  `).run();
  await db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, created_at)
    VALUES (?, 'Pulpoffe Admin', ?, ?, 'managed_admin', ?)
    ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role
  `).bind(crypto.randomUUID(), adminEmail, await hashPassword(adminPassword), new Date().toISOString()).run();
}

async function userFor(request, env) {
  if (!env.DB?.prepare) return null;
  const candidates = [];
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) candidates.push(t);
  }
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)pulpoffe_token=([^;]+)/);
  if (match) {
    try {
      const ct = decodeURIComponent(match[1]);
      if (ct && !candidates.includes(ct)) candidates.push(ct);
    } catch {}
  }
  if (!candidates.length) return null;

  try {
    const now = new Date().toISOString();
    for (const token of candidates) {
      const row = await env.DB.prepare(
        `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.token = ? AND s.expires_at > ?`
      ).bind(token, now).first();
      if (row && !isDisabledDemoUser(env, row)) {
        const role = userRole(env, row);
        return { id: row.id, name: row.name, email: row.email, role, token };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  const source = request.headers.get('Sec-Fetch-Site');
  return !origin || origin === new URL(request.url).origin || source === 'same-origin';
}

async function readBody(request, limit = MAX_BODY_BYTES) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
    return { error: json({ error: 'Send this request as JSON.' }, 415) };
  }
  const declaredLength = Number(request.headers.get('Content-Length'));
  if (declaredLength > limit) return { error: json({ error: 'Your message is too long.' }, 413) };
  const reader = request.body?.getReader();
  if (!reader) return { error: json({ error: 'Please complete the required fields.' }, 400) };
  let bytes = 0, parts = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); return { error: json({ error: 'Your message is too long.' }, 413) }; }
      parts.push(value);
    }
    const joined = new Uint8Array(bytes); let offset = 0;
    for (const part of parts) { joined.set(part, offset); offset += part.length; }
    const value = JSON.parse(new TextDecoder().decode(joined));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid body');
    return { value };
  } catch { return { error: json({ error: 'Please send a valid enquiry.' }, 400) }; }
}

function validateEnquiry(value) {
  const text = key => typeof value[key] === 'string' ? value[key].trim() : '';
  const item = Object.fromEntries(['name','email','company','phone','interest','volume','message'].map(k => [k, text(k)]));
  item.type = text('type').toLowerCase();
  if (text('website')) return { error: 'Please leave the website field empty.' };
  if (!['b2b','contact'].includes(item.type)) return { error: 'Choose an enquiry type.' };
  if (item.name.length < 2 || item.name.length > 100) return { error: 'Enter your name using 2–100 characters.' };
  if (item.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)) return { error: 'Enter a valid email address.' };
  if (item.type === 'b2b' && item.company.length < 2) return { error: 'Enter your company name.' };
  if (item.company.length > 160 || item.interest.length > 300 || item.volume.length > 100) return { error: 'Please shorten your company or product details.' };
  if (item.phone && !/^[+()\d\s.\-]{7,30}$/.test(item.phone)) return { error: 'Enter a valid phone number, or leave it empty.' };
  if (item.message.length < 10 || item.message.length > 3000) return { error: 'Enter a message using 10–3,000 characters.' };
  if (value.consent !== true) return { error: 'Please agree to being contacted about this enquiry.' };
  return { item };
}

const groups = ['gold','silver','diamond','instant','flavoured','fermented','roasted'];
const DEFAULT_COLLECTIONS = [
  { id: 'gold', label: 'Gold (Flavoured)' },
  { id: 'silver', label: 'Silver (Filter & Pure)' },
  { id: 'diamond', label: 'Diamond (Single-Estate)' }
];

async function getCollections(db) {
  if (!db?.prepare) return DEFAULT_COLLECTIONS;
  try {
    const row = await db.prepare("SELECT value FROM site_settings WHERE key='collections'").first();
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return DEFAULT_COLLECTIONS;
}
const SOCIAL_KEYS = new Set(['instagram', 'facebook', 'linkedin', 'youtube']);
const REQUIRED_SITE_KEYS = new Set(['headline', 'intro', 'storyTitle', 'story']);
const siteDefaults = {
  headline:'Rooted in earth.\nCrafted for\nyour cup.',
  intro:'Good coffee begins long before the first sip. Discover a world of flavour, from our roots to your ritual.',
  storyTitle:'Every great cup has deep roots.',
  story:'Ours begin in Kodagu, Karnataka. A place where coffee is part of the landscape, the livelihood, and the everyday.',
  instagram:'https://www.instagram.com/pulpoffe?dmpr=MWkzZG83bDcxanp0ZA==', facebook:'', linkedin:'', youtube:'',
  shopBackText:'← Back to home',
  shopFilterAll:'All coffees',
  shopFilterGold:'Gold (Flavoured)',
  shopFilterSilver:'Silver (Filter & Pure)',
  shopFilterDiamond:'Diamond (Single-Estate)',
  shopSearchLabel:'Search coffees',
  shopSearchPlaceholder:'Try choco orange, freeze dried or pure...',
  shopCollectionNote:'All coffees 100% sourced from Kodagu, Karnataka. Hand-packed in sealed aroma-lock pouches and jars.',
  shopGstLabel:'5% GST incl.'
};

function sanitizeProductDetails(value, basePrice) {
  const d = {};
  const str = (k, max) => {
    if (typeof value[k] !== 'string') return null;
    const t = value[k].trim();
    if (t.length > max) return { error: `Field "${k}" must be under ${max} characters.` };
    return { val: t };
  };
  for (const [key, max] of [
    ['range', 80], ['processing', 50], ['origin', 100], ['description', 1500],
    ['waterTemp', 40], ['ratio', 60], ['steepTime', 60], ['servingSuggestion', 300], ['taxNote', 40]
  ]) {
    const res = str(key, max);
    if (res?.error) return res;
    if (res && res.val) d[key] = res.val;
  }
  if (Array.isArray(value.flavorNotes)) {
    d.flavorNotes = value.flavorNotes
      .map(x => typeof x === 'string' ? x.trim() : '')
      .filter(Boolean)
      .slice(0, 8)
      .map(x => x.slice(0, 40));
  }
  if (value.rating !== undefined && value.rating !== null && value.rating !== '') {
    const r = Number(value.rating);
    if (!Number.isFinite(r) || r < 1 || r > 5) return { error: 'Rating must be between 1.0 and 5.0.' };
    d.rating = Math.round(r * 10) / 10;
  }
  for (const metric of ['acidity', 'body', 'aroma', 'sweetness']) {
    if (value[metric] !== undefined && value[metric] !== null && value[metric] !== '') {
      const m = Number(value[metric]);
      if (!Number.isFinite(m) || m < 0 || m > 100) return { error: `Sensory metric "${metric}" must be between 0 and 100.` };
      d[metric] = Math.round(m);
    }
  }
  if (value.prices && typeof value.prices === 'object' && !Array.isArray(value.prices)) {
    const cleanPrices = {};
    for (const size of ['100g', '200g', '250g', '500g']) {
      const rawP = size === '100g' && basePrice != null ? (value.prices['100g'] ?? basePrice) : value.prices[size];
      if (rawP === undefined || rawP === null || rawP === '') continue;
      const n = Number(rawP);
      if (!Number.isFinite(n) || n <= 0 || n > 10000000 || Math.abs(n * 100 - Math.round(n * 100)) > 0.00001) {
        return { error: `Enter a valid INR price for ${size}.` };
      }
      cleanPrices[size] = n;
    }
    if (Object.keys(cleanPrices).length) d.prices = cleanPrices;
  }
  if (value.discountPercent !== undefined && value.discountPercent !== null && value.discountPercent !== '') {
    const dp = Number(value.discountPercent);
    if (!Number.isFinite(dp) || dp < 0 || dp > 90) return { error: 'Discount percentage must be between 0 and 90.' };
    if (dp > 0) d.discountPercent = Math.round(dp);
  }
  if (typeof value.outOfStock === 'boolean') d.outOfStock = value.outOfStock;
  if (typeof value.featured === 'boolean') d.featured = value.featured;
  if (typeof value.visible === 'boolean') d.visible = value.visible;
  return { details: d };
}

async function management(request, env, path, user) {
  const db = env.DB;
  const productDb = env.PRODUCT_DB || db;
  if (!db?.prepare) return json({error:'The store is temporarily unavailable.'},503);
  if (path.startsWith('/api/admin/')) {
    if (!user) return json({error:'Sign in to continue.'},401);
    if (user.role !== 'admin') return json({error:'Administrator access required.'},403);
  }
  if (request.method === 'GET') {
    if (path === '/api/products') {
      const rows = await productDb.prepare('SELECT id, category AS `group`, name, note, pack, price, image, images_json, details_json FROM products ORDER BY rowid').all();
      const products = (rows.results || []).map(row => {
        let images = [];
        try { images = JSON.parse(row.images_json || '[]'); } catch {}
        if (!Array.isArray(images) || !images.length) images = row.image ? [row.image] : [];
        let details = {};
        try { details = JSON.parse(row.details_json || '{}'); } catch {}
        if (!details || typeof details !== 'object' || Array.isArray(details)) details = {};
        return {
          ...details,
          id: row.id,
          group: row.group,
          name: row.name,
          note: row.note,
          pack: row.pack,
          price: row.price,
          image: images[0] || row.image || '',
          images
        };
      });
      return json({ products });
    }
    if (path === '/api/collections') {
      return json({ collections: await getCollections(db) });
    }
    if (path === '/api/site-content') {
      const row = await db.prepare("SELECT value FROM site_settings WHERE key='content'").first();
      return json({...siteDefaults,...(row ? JSON.parse(row.value) : {})});
    }
    if (path === '/api/admin/people') {
      const rows = await db.prepare('SELECT name,email,first_seen,last_seen FROM portal_accounts ORDER BY last_seen DESC').all();
      return json({people:rows.results});
    }
  }
  if (!path.startsWith('/api/admin/')) return json({error:'Unsupported action.'},405);
  if (!sameOrigin(request)) return json({error:'Reload the page and try again.'},403);
  const productPath = /^\/api\/admin\/products(?:\/([\w-]+))?$/.exec(path);
  const id = productPath?.[1];
  if (id && request.method === 'DELETE') {
    const result = await productDb.prepare('DELETE FROM products WHERE id=?').bind(id).run();
    return result.meta.changes ? json({removed:true}) : json({error:'Product no longer exists.'},404);
  }
  const payload = await readBody(request, 900000);
  if (payload.error) return payload.error;
  const value = payload.value;
  if (path === '/api/admin/collections' && request.method === 'PUT') {
    const rawList = value?.collections;
    if (!Array.isArray(rawList) || !rawList.length || rawList.length > 20) {
      return json({ error: 'Provide between 1 and 20 coffee collections.' }, 400);
    }
    const clean = [];
    const seen = new Set();
    for (const item of rawList) {
      const label = typeof item?.label === 'string' ? item.label.trim() : '';
      if (!label || label.length > 60) return json({ error: 'Each collection needs a name (1–60 characters).' }, 400);
      let cid = typeof item?.id === 'string' ? item.id.trim().toLowerCase() : '';
      if (!cid) {
        cid = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
      }
      if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(cid)) {
        return json({ error: `Invalid collection ID "${cid}". Use letters, numbers, hyphens, or underscores.` }, 400);
      }
      if (seen.has(cid)) return json({ error: `Duplicate collection key "${cid}".` }, 400);
      seen.add(cid);
      clean.push({ id: cid, label });
    }
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('collections',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(JSON.stringify(clean), new Date().toISOString()).run();
    return json({ collections: clean });
  }
  if (productPath && ((!id && request.method === 'POST') || (id && request.method === 'PUT'))) {
    const {group,name,note,pack,price} = value;
    const validCollections = new Set([...groups, ...(await getCollections(db)).map(c => c.id)]);
    if (!validCollections.has(group) || typeof name !== 'string' || !name.trim() || name.length>140 ||
        typeof note !== 'string' || note.length>600 || typeof pack !== 'string' || pack.length>80 ||
        (price !== null && (!Number.isFinite(price) || price <= 0 || price>10000000 || Math.abs(price*100-Math.round(price*100))>.00001)))
      return json({error:'Check the product name, collection, pack and INR price.'},400);

    const validateImg = (raw) => {
      const img = typeof raw === 'string' ? raw.trim() : '';
      if (!img) return { val: '' };
      const isMediaPath = /^media\/[a-zA-Z0-9_./-]+\.(webp|jpg|jpeg|png|svg)$/.test(img);
      const isDataUri = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(img);
      if (!isMediaPath && !isDataUri) return { error: 'Choose a valid media/... path or JPEG/WebP image.' };
      if (isDataUri) {
        if (img.length > 160000) return { error: 'Each image file must be under 160 KB.' };
        const bytes = atob(img.split(',')[1]);
        if (!(bytes.startsWith('\xff\xd8\xff') || (bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP'))) {
          return { error: 'Invalid image file.' };
        }
      }
      return { val: img };
    };

    let images = [];
    if (Array.isArray(value.images)) {
      if (value.images.length > 6) return json({ error: 'Upload up to 6 photos per product.' }, 400);
      for (const raw of value.images) {
        const res = validateImg(raw);
        if (res.error) return json({ error: res.error }, 400);
        if (res.val) images.push(res.val);
      }
    }
    let image = value.image;
    if (image === undefined && id && !images.length) {
      const existing = await productDb.prepare('SELECT image, images_json FROM products WHERE id=?').bind(id).first();
      image = existing?.image || '';
      try { const exImgs = JSON.parse(existing?.images_json || '[]'); if (Array.isArray(exImgs) && exImgs.length) images = exImgs; } catch {}
    } else if (image !== undefined) {
      const res = validateImg(image);
      if (res.error) return json({ error: res.error }, 400);
      image = res.val;
    }
    if (!images.length && image) images = [image];
    if (images.length) image = images[0];
    image = typeof image === 'string' ? image : '';
    const imagesJson = JSON.stringify(images);

    const detailsRes = sanitizeProductDetails(value, price);
    if (detailsRes.error) return json({ error: detailsRes.error }, 400);
    const detailsJson = JSON.stringify(detailsRes.details);

    const fields=[group,name.trim(),note.trim(),pack.trim(),price,image,imagesJson,detailsJson];
    if (id) {
      const result=await productDb.prepare('UPDATE products SET category=?,name=?,note=?,pack=?,price=?,image=?,images_json=?,details_json=? WHERE id=?').bind(...fields,id).run();
      return result.meta.changes ? json({id, images, ...detailsRes.details}) : json({error:'Product no longer exists.'},404);
    }
    const newId=crypto.randomUUID();
    await productDb.prepare('INSERT INTO products(category,name,note,pack,price,image,images_json,details_json,id) VALUES(?,?,?,?,?,?,?,?,?)').bind(...fields,newId).run();
    return json({id:newId, images, ...detailsRes.details},201);
  }
  if (path==='/api/admin/site-content' && request.method==='PUT') {
    const existingRow = await db.prepare("SELECT value FROM site_settings WHERE key='content'").first();
    let prev = {};
    try { prev = existingRow?.value ? JSON.parse(existingRow.value) : {}; } catch {}
    const copy={ ...siteDefaults, ...prev };
    for (const key of Object.keys(siteDefaults)) {
      if (!(key in value)) continue;
      const field=value[key];
      if(typeof field!=='string'||field.length>1200) return json({error:'Check the website content fields.'},400);
      copy[key]=field.trim();
      if(REQUIRED_SITE_KEYS.has(key) && !copy[key]) return json({error:'Homepage text is required.'},400);
      if(SOCIAL_KEYS.has(key) && copy[key]) {
        try { if(new URL(copy[key]).protocol!=='https:') throw Error(); }
        catch { return json({error:'Use a complete HTTPS address for social profiles.'},400); }
      }
    }
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('content',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(JSON.stringify(copy),new Date().toISOString()).run();
    return json(copy);
  }
  return json({error:'Unsupported action.'},405);
}

async function ensureTables(db, enableDemoAccounts) {
  if (!db?.prepare) return;
  try {
    try { await db.prepare("ALTER TABLE products ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]'").run(); } catch {}
    try { await db.prepare("ALTER TABLE products ADD COLUMN details_json TEXT NOT NULL DEFAULT '{}'").run(); } catch {}
    await db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TEXT NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`).run();
    if (enableDemoAccounts) {
      await db.prepare(`INSERT OR IGNORE INTO users (id, name, email, password_hash, role, created_at) VALUES
        (?, 'Aarav Sharma', 'customer@pulpoffe.com', 'pulpoffe_customer_salt:ea9ac6ed0bf146187e38d7178f99d819aff2d1e85fb20de72bb073f9c2f2d1ed', 'customer', '2026-11-09T00:00:00.000Z'),
        (?, 'Pulpoffe Admin', 'admin@pulpoffe.com', 'pulpoffe_admin_salt:f5eaeddc0528575570fbeaa5072305d4a2b38478dacb71051019c612296d250d', 'admin', '2026-11-09T00:00:00.000Z')`).bind(DEMO_CUSTOMER_ID, DEMO_ADMIN_ID).run();
    }
    await db.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT,
      account_email TEXT,
      idempotency_key TEXT UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_pincode TEXT NOT NULL DEFAULT '',
      shipping_city TEXT NOT NULL DEFAULT '',
      shipping_state TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL,
      subtotal_paise INTEGER NOT NULL,
      shipping_paise INTEGER NOT NULL,
      total_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      fulfillment_status TEXT NOT NULL DEFAULT 'pending',
      rzp_order_id TEXT UNIQUE,
      rzp_payment_id TEXT UNIQUE,
      rzp_signature TEXT,
      payment_method TEXT,
      paid_at TEXT,
      failure_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY NOT NULL,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      qty INTEGER NOT NULL,
      unit_price_paise INTEGER NOT NULL,
      line_total_paise INTEGER NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS payment_events (
      id TEXT PRIMARY KEY NOT NULL,
      event_id TEXT UNIQUE,
      order_id TEXT,
      rzp_order_id TEXT,
      rzp_payment_id TEXT,
      event_type TEXT NOT NULL,
      source TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL
    )`).run();
  } catch {}
}

// ── Razorpay Crypto & Order Helpers ──
const CATALOG_PRICES = {
  'gold-choco-orange': { name: 'Choco Orange', prices: { '100g': 246, '200g': 491, '250g': 614, '500g': 1229 } },
  'gold-caramel': { name: 'Caramel', prices: { '100g': 283, '200g': 566, '250g': 708, '500g': 1415 } },
  'gold-hazelnut': { name: 'Hazelnut', prices: { '100g': 210, '200g': 419, '250g': 524, '500g': 1048 } },
  'gold-almond': { name: 'Almond', prices: { '100g': 231, '200g': 461, '250g': 576, '500g': 1153 } },
  'gold-cardamom': { name: 'Cardamom', prices: { '100g': 243, '200g': 486, '250g': 608, '500g': 1216 } },
  'gold-berry': { name: 'Berry', prices: { '100g': 242, '200g': 484, '250g': 605, '500g': 1210 } },
  'gold-vanilla': { name: 'Vanilla', prices: { '100g': 242, '200g': 484, '250g': 605, '500g': 1210 } },
  'gold-mint': { name: 'Mint', prices: { '100g': 240, '200g': 480, '250g': 600, '500g': 1200 } },
  'silver-agglo-pure': { name: 'Agglo Pure', prices: { '100g': 183, '200g': 365, '250g': 457, '500g': 914 } },
  'silver-agglo-prime70': { name: 'Agglo Prime 70', prices: { '100g': 151, '200g': 302, '250g': 378, '500g': 756 } },
  'silver-agglo-imperial60': { name: 'Agglo Imperial 60', prices: { '100g': 146, '200g': 292, '250g': 365, '500g': 730 } },
  'silver-prime70': { name: 'Prime 70', prices: { '100g': 143, '200g': 286, '250g': 357, '500g': 714 } },
  'silver-imperial60': { name: 'Imperial 60', prices: { '100g': 136, '200g': 271, '250g': 339, '500g': 678 } },
  'diamond-freeze-dried': { name: 'Freeze Dried', prices: { '100g': 357, '200g': 714, '250g': 893, '500g': 1785 } },
  'diamond-spiced': { name: 'Spiced Reserve', prices: { '100g': 294, '200g': 588, '250g': 735, '500g': 1470 } }
};

const FULFILLMENT_STATUSES = new Set(['pending', 'packed', 'shipped', 'delivered', 'cancelled']);

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length || x.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

const privateOrderHeaders = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

async function orderToken(env, orderId, scope) {
  const secret = env.ORDER_LINK_SECRET;
  return secret ? hmacSha256Hex(secret, `pulpoffe/order/${scope}/${orderId}`) : null;
}

async function canAccessOrder(request, env, user, order) {
  if (!order) return false;
  if (user && (user.id === order.user_id || user.role === 'admin')) return true;
  const token = request.headers.get('X-Order-Access');
  return Boolean(token && timingSafeEqualHex(token, await orderToken(env, order.id, 'receipt')));
}

function formatOrder(row) {
  if (!row) return null;
  let items = [];
  try { items = JSON.parse(row.items_json || '[]'); } catch {}
  return {
    orderId: row.id,
    rzpOrderId: row.rzp_order_id,
    rzpPaymentId: row.rzp_payment_id,
    status: row.status,
    fulfillmentStatus: row.fulfillment_status,
    paymentMethod: row.payment_method,
    customer: {
      name: row.customer_name,
      email: row.customer_email,
      phone: row.customer_phone
    },
    address: row.shipping_address,
    pincode: row.shipping_pincode,
    city: row.shipping_city,
    state: row.shipping_state,
    items,
    subtotal: Number((row.subtotal_paise / 100).toFixed(2)),
    shipping: Number((row.shipping_paise / 100).toFixed(2)),
    total: Number((row.total_paise / 100).toFixed(2)),
    currency: row.currency || 'INR',
    paidAt: row.paid_at,
    failureReason: row.failure_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function isCheckoutText(value, min, max) {
  return value.length >= min && value.length <= max && !/[\p{Cc}<>]/u.test(value);
}

function liveCheckoutUnavailable(env) {
  return env.REQUIRE_LIVE_PAYMENTS === '1' &&
    !(env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
}

async function resolveServerOrderItems(db, rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) {
    return { error: 'Your basket is empty or has too many line items.' };
  }
  const resolved = [];
  const seenPacks = new Set();
  let subtotalPaise = 0;
  for (const entry of rawItems) {
    const rawId = typeof entry?.id === 'string' ? entry.id.trim() : '';
    const qty = entry?.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { error: 'Invalid item quantity in basket.' };
    }
    const [baseId, packSize = '100g', extra] = rawId.split('__');
    if (!baseId || baseId.length > 100 || extra !== undefined || !['100g', '200g', '250g', '500g'].includes(packSize)) {
      return { error: 'Choose a valid product and pack size.' };
    }
    const packKey = `${baseId}__${packSize}`;
    if (seenPacks.has(packKey)) return { error: 'Combine duplicate packs into a single basket item.' };
    seenPacks.add(packKey);
    let productName = '';
    let unitPriceInr = 0;

    const catEntry = Object.hasOwn(CATALOG_PRICES, baseId) ? CATALOG_PRICES[baseId] : null;
    let dbProd = null;
    if (db?.prepare) {
      dbProd = await db.prepare('SELECT id, name, price, details_json FROM products WHERE id = ?').bind(baseId).first();
    }
    if (dbProd && Number.isFinite(Number(dbProd.price)) && Number(dbProd.price) > 0) {
      let details = null;
      try { details = dbProd.details_json ? JSON.parse(dbProd.details_json) : null; } catch {}
      if (details?.outOfStock === true) {
        return { error: `${dbProd.name} is currently out of stock.` };
      }
      const customPackPrice = Number(details?.prices?.[packSize]);
      const basePrice = Number(dbProd.price);
      if (Number.isFinite(customPackPrice) && customPackPrice > 0) {
        unitPriceInr = customPackPrice;
      } else if (catEntry && catEntry.prices['100g'] === basePrice && catEntry.prices[packSize]) {
        unitPriceInr = catEntry.prices[packSize];
      } else {
        const mult = { '100g': 1, '200g': 2, '250g': 2.5, '500g': 5 }[packSize] || 1;
        unitPriceInr = Math.round(basePrice * mult);
      }
      const dp = Number(details?.discountPercent);
      if (Number.isFinite(dp) && dp > 0 && dp < 100) {
        unitPriceInr = Math.max(1, Math.round(unitPriceInr * (100 - dp) / 100));
      }
      productName = `${dbProd.name} (${packSize})`;
    } else if (catEntry) {
      productName = `${catEntry.name} (${packSize})`;
      unitPriceInr = catEntry.prices[packSize] || catEntry.prices['100g'];
    }
    if (!unitPriceInr || unitPriceInr <= 0) {
      return { error: 'A product in your basket is unavailable.' };
    }
    const unitPricePaise = Math.round(unitPriceInr * 100);
    const lineTotalPaise = unitPricePaise * qty;
    subtotalPaise += lineTotalPaise;
    resolved.push({
      id: rawId,
      productId: baseId,
      name: productName,
      pack: `${packSize} pack`,
      packSize,
      qty,
      price: unitPriceInr,
      unitPricePaise,
      lineTotalPaise
    });
  }
  let shippingThresholdInr = DEFAULT_STORE_CONFIG.freeShippingThreshold;
  let shippingFeeInr = DEFAULT_STORE_CONFIG.shippingFee;
  if (db?.prepare) {
    try {
      const cfgRow = await db.prepare("SELECT value FROM site_settings WHERE key = 'store_config'").first();
      if (cfgRow?.value) {
        const parsed = JSON.parse(cfgRow.value);
        if (Number.isFinite(Number(parsed.freeShippingThreshold)) && Number(parsed.freeShippingThreshold) >= 0) {
          shippingThresholdInr = Number(parsed.freeShippingThreshold);
        }
        if (Number.isFinite(Number(parsed.shippingFee)) && Number(parsed.shippingFee) >= 0) {
          shippingFeeInr = Number(parsed.shippingFee);
        }
      }
    } catch {}
  }
  const shippingPaise = subtotalPaise >= Math.round(shippingThresholdInr * 100) ? 0 : Math.round(shippingFeeInr * 100);
  const totalPaise = subtotalPaise + shippingPaise;
  return { items: resolved, subtotalPaise, shippingPaise, totalPaise };
}

async function logPaymentEvent(db, { eventId = null, orderId = null, rzpOrderId = null, rzpPaymentId = null, eventType, source, payload }) {
  if (!db?.prepare) return;
  try {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const payloadJson = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
    await db.prepare(
      `INSERT OR IGNORE INTO payment_events (id, event_id, order_id, rzp_order_id, rzp_payment_id, event_type, source, payload_json, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, eventId, orderId, rzpOrderId, rzpPaymentId, eventType, source, payloadJson, now).run();
  } catch {}
}

async function api(request, env, path) {
  await ensureTables(env.DB, env.ENABLE_DEMO_ACCOUNTS === '1');
  const user = await userFor(request, env);

  // ── Authentication Endpoints ──
  if (path === '/api/auth/register' && request.method === 'POST') {
    if (!env.DB?.prepare) return json({ error: 'Database service unavailable.' }, 503);
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const { name, email, password } = payload.value || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return json({ error: 'Please enter a name between 2 and 100 characters.' }, 400);
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return json({ error: 'Please enter a valid email address.' }, 400);
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
      return json({ error: 'Password must be at least 6 characters long.' }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(cleanEmail).first();
    if (existing) {
      return json({ error: 'An account with this email address already exists. Please sign in.' }, 409);
    }

    const role = userRole(env, { email: cleanEmail, role: 'customer' });
    const passwordHash = await hashPassword(password);
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();

    await env.DB.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(userId, name.trim(), cleanEmail, passwordHash, role, now).run();

    // Create session (valid for 30 days)
    const token = crypto.randomUUID() + '-' + crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).bind(token, userId, expiresAt, now).run();

    // Update portal_accounts registry
    await env.DB.prepare(
      'INSERT INTO portal_accounts(id,name,email,first_seen,last_seen) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email,last_seen=excluded.last_seen'
    ).bind(userId, name.trim(), cleanEmail, now, now).run();

    const cookieHeader = sessionCookie(request, token, 2592000);
    return json({
      token,
      user: { id: userId, name: name.trim(), email: cleanEmail, role }
    }, 201, { 'Set-Cookie': cookieHeader });
  }

  if (path === '/api/auth/login' && request.method === 'POST') {
    if (!env.DB?.prepare) return json({ error: 'Database service unavailable.' }, 503);
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const { email, password } = payload.value || {};

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return json({ error: 'Please enter your email and password.' }, 400);
    }

    const cleanEmail = email.trim().toLowerCase();
    const row = await env.DB.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?').bind(cleanEmail).first();
    if (!row || isDisabledDemoUser(env, row) || !(await verifyPassword(password, row.password_hash))) {
      return json({ error: 'Invalid email or password.' }, 401);
    }

    const role = userRole(env, row);
    const token = crypto.randomUUID() + '-' + crypto.randomUUID();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).bind(token, row.id, expiresAt, now).run();

    await env.DB.prepare(
      'INSERT INTO portal_accounts(id,name,email,first_seen,last_seen) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email,last_seen=excluded.last_seen'
    ).bind(row.id, row.name, cleanEmail, now, now).run();

    const cookieHeader = sessionCookie(request, token, 2592000);
    return json({
      token,
      user: { id: row.id, name: row.name, email: cleanEmail, role }
    }, 200, { 'Set-Cookie': cookieHeader });
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    if (user?.token && env.DB?.prepare) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(user.token).run();
    }
    const cookieHeader = sessionCookie(request, '', 0);
    return json({ success: true }, 200, { 'Set-Cookie': cookieHeader });
  }

  if (path === '/api/me' && request.method === 'GET') {
    if (user && env.DB?.prepare) {
      const now = new Date().toISOString();
      await env.DB.prepare('INSERT INTO portal_accounts(id,name,email,first_seen,last_seen) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email,last_seen=excluded.last_seen').bind(user.id, user.name, user.email, now, now).run();
    }
    return json({ authenticated: !!user, user });
  }

  if (['/api/products','/api/collections','/api/site-content','/api/admin/people','/api/admin/collections','/api/admin/site-content'].includes(path) || /^\/api\/admin\/products(?:\/|$)/.test(path)) {
    return management(request, env, path, user);
  }

  // ── Razorpay Webhook (No sameOrigin check; verified strictly by X-Razorpay-Signature) ──
  if (path === '/api/webhooks/razorpay' && request.method === 'POST') {
    if (!env.DB?.prepare) return json({ error: 'Database unavailable.' }, 503);
    const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) return json({ error: 'Webhook secret is not configured.' }, 503);

    const rawBody = await request.text();
    const signature = request.headers.get('X-Razorpay-Signature') || '';
    const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);
    if (!timingSafeEqualHex(signature, expectedSig)) {
      return json({ error: 'Invalid webhook signature.' }, 400);
    }

    const eventId = (request.headers.get('X-Razorpay-Event-Id') || '').trim() || null;
    if (eventId) {
      const dup = await env.DB.prepare('SELECT id FROM payment_events WHERE event_id = ?').bind(eventId).first();
      if (dup) {
        return json({ received: true, duplicate: true });
      }
    }

    let evt;
    try { evt = JSON.parse(rawBody); } catch { return json({ error: 'Invalid JSON payload.' }, 400); }

    const eventType = String(evt?.event || 'unknown');
    const payEntity = evt?.payload?.payment?.entity || {};
    const ordEntity = evt?.payload?.order?.entity || {};
    const rzpOrderId = payEntity.order_id || ordEntity.id || null;
    const rzpPaymentId = payEntity.id || null;
    const paymentMethod = payEntity.method || null;
    const now = new Date().toISOString();

    let orderRow = null;
    if (rzpOrderId) {
      orderRow = await env.DB.prepare('SELECT * FROM orders WHERE rzp_order_id = ?').bind(rzpOrderId).first();
    }
    if (!orderRow && ordEntity.receipt) {
      orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(ordEntity.receipt).first();
    }

    if (orderRow) {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        if (!['paid', 'refunded'].includes(orderRow.status)) {
          await env.DB.prepare(
            `UPDATE orders SET status = 'paid', rzp_payment_id = COALESCE(?, rzp_payment_id), payment_method = COALESCE(?, payment_method), paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?`
          ).bind(rzpPaymentId, paymentMethod, now, now, orderRow.id).run();
        }
      } else if (eventType === 'payment.failed') {
        if (!['paid', 'refunded'].includes(orderRow.status)) {
          const reason = payEntity.error_description || payEntity.error_reason || 'Payment failed';
          await env.DB.prepare(
            `UPDATE orders SET status = 'failed', rzp_payment_id = COALESCE(?, rzp_payment_id), failure_reason = ?, updated_at = ? WHERE id = ?`
          ).bind(rzpPaymentId, reason, now, orderRow.id).run();
        }
      } else if (eventType === 'refund.processed' || eventType === 'payment.refunded') {
        await env.DB.prepare(
          `UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?`
        ).bind(now, orderRow.id).run();
      }
    }

    await logPaymentEvent(env.DB, {
      eventId,
      orderId: orderRow?.id || ordEntity.receipt || null,
      rzpOrderId,
      rzpPaymentId,
      eventType,
      source: 'webhook',
      payload: rawBody
    });

    return json({ received: true, event: eventType, orderId: orderRow?.id || null });
  }

  // ── Orders: Create (Idempotent + Server-Side Pricing + Razorpay Orders API) ──
  if (path === '/api/orders/create' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified. Reload the page and try again.' }, 403);
    if (liveCheckoutUnavailable(env)) return json({ error: 'Online checkout is temporarily unavailable.' }, 503);
    if (!env.DB?.prepare) return json({ error: 'Order service is temporarily unavailable.' }, 503);

    const payload = await readBody(request, 65536);
    if (payload.error) return payload.error;
    const body = payload.value || {};
    if (!env.ORDER_LINK_SECRET) return json({ error: 'Order access is unavailable.' }, 503);

    const idempotencyKey = (request.headers.get('Idempotency-Key') || body.idempotencyKey || '').toString().trim().slice(0, 128) || null;
    if (idempotencyKey) {
      const existing = await env.DB.prepare('SELECT * FROM orders WHERE idempotency_key = ?').bind(idempotencyKey).first();
      if (existing && ['created', 'attempted', 'paid'].includes(existing.status)) {
        const key = existing.rzp_order_id?.startsWith('order_demo_') ? 'rzp_test_PulpoffeDemoKey' : env.RAZORPAY_KEY_ID;
        return json({
          orderId: existing.id,
          accessToken: await orderToken(env, existing.id, 'receipt'),
          rzpOrderId: existing.rzp_order_id,
          amount: existing.total_paise,
          currency: existing.currency,
          key,
          status: existing.status,
          subtotal: existing.subtotal_paise / 100,
          shipping: existing.shipping_paise / 100,
          total: existing.total_paise / 100,
          idempotent: true
        });
      }
    }

    const c = body.customer || {};
    const name = typeof c.name === 'string' ? c.name.trim() : '';
    const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
    const phone = typeof c.phone === 'string' ? c.phone.trim() : '';
    if (!isCheckoutText(name, 2, 100)) return json({ field: 'name', error: 'Enter your full name (2–100 characters).' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isCheckoutText(email, 3, 254)) {
      return json({ field: 'email', error: 'Enter a valid email address.' }, 400);
    }
    const phoneDigits = phone.replace(/[ ().-]/g, '');
    if (phone.length > 24 || !/^(?:\+?91)?[6-9][0-9]{9}$/.test(phoneDigits)) {
      return json({ field: 'phone', error: 'Enter a valid 10-digit Indian mobile number.' }, 400);
    }

    const shippingAddress = typeof body.shippingAddress === 'string' ? body.shippingAddress.trim() : '';
    const pincode = typeof body.pincode === 'string' ? body.pincode.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const state = typeof body.state === 'string' ? body.state.trim() : '';
    const street = typeof body.street === 'string' ? body.street.trim() : '';
    if (!isCheckoutText(shippingAddress, 5, 500) || (body.street !== undefined && !isCheckoutText(street, 5, 350))) {
      return json({ field: 'address', error: 'Enter your house number and street address.' }, 400);
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode)) return json({ field: 'pincode', error: 'Enter a valid 6-digit postal PIN code.' }, 400);
    if (!isCheckoutText(city, 2, 100) || !/\p{L}/u.test(city)) return json({ field: 'city', error: 'Enter a valid city or district.' }, 400);
    if (!isCheckoutText(state, 2, 80) || !/\p{L}/u.test(state)) return json({ field: 'state', error: 'Enter a valid state or union territory.' }, 400);

    const priced = await resolveServerOrderItems(env.PRODUCT_DB || env.DB, body.items);
    if (priced.error) return json({ error: priced.error }, 400);

    const orderId = 'PLF-' + Math.floor(100000 + Math.random() * 900000);
    const keyId = env.RAZORPAY_KEY_ID || '';
    const keySecret = env.RAZORPAY_KEY_SECRET || '';
    const hasLiveKeys = Boolean(keyId && keySecret && !keyId.includes('DemoKey'));

    let rzpOrderId = 'order_demo_' + crypto.randomUUID().replace(/-/g, '').slice(0, 14);
    if (hasLiveKeys) {
      try {
        const auth = btoa(`${keyId}:${keySecret}`);
        const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            amount: priced.totalPaise,
            currency: 'INR',
            receipt: orderId,
            notes: {
              orderId,
              customerEmail: email,
              customerName: name
            }
          })
        });
        const rzpData = await rzpResp.json();
        if (!rzpResp.ok || !rzpData?.id) {
          const msg = rzpData?.error?.description || 'Failed to create Razorpay order.';
          return json({ error: msg }, 502);
        }
        rzpOrderId = rzpData.id;
      } catch {
        return json({ error: 'Unable to reach Razorpay Orders API. Please try again.' }, 502);
      }
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO orders (
        id, user_id, account_email, idempotency_key,
        customer_name, customer_email, customer_phone,
        shipping_address, shipping_pincode, shipping_city, shipping_state,
        items_json, subtotal_paise, shipping_paise, total_paise, currency,
        status, fulfillment_status, rzp_order_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', 'created', 'pending', ?, ?, ?)`
    ).bind(
      orderId, user?.id || null, user?.email || null, idempotencyKey,
      name, email, phone,
      street ? `${street}, ${city}, ${state} - ${pincode}` : shippingAddress, pincode, city, state,
      JSON.stringify(priced.items), priced.subtotalPaise, priced.shippingPaise, priced.totalPaise,
      rzpOrderId, now, now
    ).run();

    for (const item of priced.items) {
      await env.DB.prepare(
        `INSERT INTO order_items (id, order_id, product_id, product_name, pack_size, qty, unit_price_paise, line_total_paise)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(crypto.randomUUID(), orderId, item.productId, item.name, item.packSize, item.qty, item.unitPricePaise, item.lineTotalPaise).run();
    }

    return json({
      orderId,
      accessToken: await orderToken(env, orderId, 'receipt'),
      rzpOrderId,
      amount: priced.totalPaise,
      currency: 'INR',
      key: hasLiveKeys ? keyId : 'rzp_test_PulpoffeDemoKey',
      status: 'created',
      subtotal: priced.subtotalPaise / 100,
      shipping: priced.shippingPaise / 100,
      total: priced.totalPaise / 100
    }, 201);
  }

  // ── Orders: Verify Payment Callback (Idempotent HMAC-SHA256 Check) ──
  if (path === '/api/orders/verify' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Order service is temporarily unavailable.' }, 503);

    const payload = await readBody(request, 65536);
    if (payload.error) return payload.error;
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = payload.value || {};

    if (typeof razorpay_payment_id !== 'string' || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(razorpay_payment_id) ||
        typeof razorpay_order_id !== 'string' || !/^order_[A-Za-z0-9_-]{1,120}$/.test(razorpay_order_id) ||
        (orderId !== undefined && (typeof orderId !== 'string' || !/^PLF-[0-9]{6}$/.test(orderId)))) {
      return json({ error: 'Missing payment verification details.' }, 400);
    }

    let orderRow = null;
    if (razorpay_order_id) {
      orderRow = await env.DB.prepare('SELECT * FROM orders WHERE rzp_order_id = ?').bind(razorpay_order_id).first();
    }
    if (!orderRow && orderId) {
      orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
    }

    if (!(await canAccessOrder(request, env, user, orderRow))) {
      return json({ error: 'Order not found.' }, 404, privateOrderHeaders);
    }
    if (razorpay_order_id !== orderRow.rzp_order_id || (orderId && orderId !== orderRow.id)) {
      return json({ error: 'Payment does not match this order.' }, 400);
    }
    if (orderRow.status === 'refunded') return json({ error: 'Payment was refunded.' }, 409);

    // Idempotent return if already verified/paid
    if (orderRow.status === 'paid' && orderRow.rzp_payment_id === razorpay_payment_id) {
      return json({ verified: true, alreadyProcessed: true, order: formatOrder(orderRow) });
    }

    const isDemoOrder = String(orderRow.rzp_order_id || '').startsWith('order_demo_');
    if (isDemoOrder && env.REQUIRE_LIVE_PAYMENTS === '1') {
      return json({ error: 'This payment must be started again.' }, 409);
    }
    const keySecret = env.RAZORPAY_KEY_SECRET || '';
    if (!isDemoOrder) {
      if (!keySecret || !razorpay_signature) {
        return json({ error: 'Missing payment signature.' }, 400);
      }
      const expected = await hmacSha256Hex(keySecret, `${orderRow.rzp_order_id}|${razorpay_payment_id}`);
      if (!timingSafeEqualHex(razorpay_signature, expected)) {
        await logPaymentEvent(env.DB, {
          orderId: orderRow.id,
          rzpOrderId: orderRow.rzp_order_id,
          rzpPaymentId: razorpay_payment_id,
          eventType: 'callback.invalid_signature',
          source: 'callback',
          payload: payload.value
        });
        return json({ error: 'Payment signature verification failed.' }, 400);
      }
    }

    const now = new Date().toISOString();
    const result = await env.DB.prepare(
      `UPDATE orders SET status = 'paid', rzp_payment_id = ?, rzp_signature = ?, paid_at = COALESCE(paid_at, ?), updated_at = ?
       WHERE id = ? AND rzp_order_id = ? AND status IN ('created', 'attempted', 'failed')`
    ).bind(razorpay_payment_id, typeof razorpay_signature === 'string' ? razorpay_signature || null : null,
      now, now, orderRow.id, razorpay_order_id).run();
    if (!result.meta.changes) {
      const current = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderRow.id).first();
      if (current?.status === 'paid' && current.rzp_payment_id === razorpay_payment_id) {
        return json({ verified: true, alreadyProcessed: true, order: formatOrder(current) });
      }
      return json({ error: 'This payment no longer matches the active order.' }, 409);
    }

    await logPaymentEvent(env.DB, {
      orderId: orderRow.id,
      rzpOrderId: orderRow.rzp_order_id,
      rzpPaymentId: razorpay_payment_id,
      eventType: 'callback.verified',
      source: 'callback',
      payload: payload.value
    });

    const updated = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderRow.id).first();
    return json({ verified: true, order: formatOrder(updated) });
  }

  // ── Orders: Mark Failed / Cancelled (Never downgrades a paid order) ──
  if (path === '/api/orders/fail' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const { orderId, razorpay_order_id, reason } = payload.value || {};
    if (!orderId && !razorpay_order_id) return json({ error: 'Missing order reference.' }, 400);

    let orderRow = razorpay_order_id
      ? await env.DB.prepare('SELECT * FROM orders WHERE rzp_order_id = ?').bind(razorpay_order_id).first()
      : null;
    if (!orderRow && orderId) {
      orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
    }
    if (!(await canAccessOrder(request, env, user, orderRow))) return json({ error: 'Order not found.' }, 404, privateOrderHeaders);
    if (orderRow.status === 'paid') {
      return json({ order: formatOrder(orderRow), alreadyPaid: true });
    }

    const now = new Date().toISOString();
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : 'Payment cancelled or not completed';
    await env.DB.prepare(
      `UPDATE orders SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ? AND status IN ('created', 'attempted', 'failed')`
    ).bind(cleanReason, now, orderRow.id).run();

    await logPaymentEvent(env.DB, {
      orderId: orderRow.id,
      rzpOrderId: orderRow.rzp_order_id,
      eventType: cleanReason.toLowerCase().includes('cancel') ? 'checkout.cancelled' : 'checkout.failed',
      source: 'callback',
      payload: { orderId: orderRow.id, reason: cleanReason }
    });

    const updated = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderRow.id).first();
    return json({ order: formatOrder(updated) });
  }

  // ── Orders: Retry Payment on an Existing Unpaid / Failed Order ──
  if (path === '/api/orders/retry' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    if (liveCheckoutUnavailable(env)) return json({ error: 'Online checkout is temporarily unavailable.' }, 503);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const { orderId } = payload.value || {};
    if (!orderId) return json({ error: 'Missing orderId.' }, 400);

    const orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
    if (!(await canAccessOrder(request, env, user, orderRow))) return json({ error: 'Order not found.' }, 404, privateOrderHeaders);
    if (orderRow.status === 'refunded') return json({ error: 'Payment was refunded.' }, 409);
    if (orderRow.status === 'paid') {
      return json({ alreadyPaid: true, order: formatOrder(orderRow) });
    }

    const keyId = env.RAZORPAY_KEY_ID || '';
    const keySecret = env.RAZORPAY_KEY_SECRET || '';
    const hasLiveKeys = Boolean(keyId && keySecret && !keyId.includes('DemoKey'));

    let nextRzpOrderId = 'order_demo_' + crypto.randomUUID().replace(/-/g, '').slice(0, 14);
    if (hasLiveKeys) {
      try {
        const auth = btoa(`${keyId}:${keySecret}`);
        const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { 'Authorization': `Basic ${auth}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: orderRow.total_paise,
            currency: orderRow.currency || 'INR',
            receipt: orderRow.id,
            notes: { orderId: orderRow.id, retry: 'true', customerEmail: orderRow.customer_email }
          })
        });
        const rzpData = await rzpResp.json();
        if (!rzpResp.ok || !rzpData?.id) {
          return json({ error: rzpData?.error?.description || 'Failed to create retry payment order.' }, 502);
        }
        nextRzpOrderId = rzpData.id;
      } catch {
        return json({ error: 'Unable to reach Razorpay Orders API. Please try again.' }, 502);
      }
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      `UPDATE orders SET status = 'created', rzp_order_id = ?, failure_reason = NULL, updated_at = ? WHERE id = ? AND status IN ('created', 'attempted', 'failed')`
    ).bind(nextRzpOrderId, now, orderRow.id).run();

    return json({
      orderId: orderRow.id,
      rzpOrderId: nextRzpOrderId,
      amount: orderRow.total_paise,
      currency: orderRow.currency || 'INR',
      key: hasLiveKeys ? keyId : 'rzp_test_PulpoffeDemoKey',
      order: formatOrder(orderRow)
    });
  }

  // ── Orders: Customer Order History & Single Receipt Lookup ──
  if (path === '/api/orders' && request.method === 'GET') {
    if (!user) return json({ error: 'Sign in to view your orders.' }, 401);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const rows = await env.DB.prepare(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
    ).bind(user.id).all();
    const formattedOrders = await Promise.all((rows.results || []).map(async row => ({
      ...formatOrder(row),
      trackingToken: row.paid_at ? await orderToken(env, row.id, 'tracking') : null
    })));
    return json({ orders: formattedOrders }, 200, privateOrderHeaders);
  }

  if (path === '/api/order-tracking' && request.method === 'GET') {
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503, privateOrderHeaders);
    const id = new URL(request.url).searchParams.get('orderId');
    const token = request.headers.get('X-Order-Tracking');
    if (!id || !token || !timingSafeEqualHex(token, await orderToken(env, id, 'tracking'))) {
      return json({ error: 'Tracking link is unavailable.' }, 404, privateOrderHeaders);
    }
    const order = await env.DB.prepare(
      'SELECT id, status, paid_at, updated_at, fulfillment_status, shipping_city, shipping_state, items_json, subtotal_paise, shipping_paise, total_paise, currency FROM orders WHERE id = ?'
    ).bind(id).first();
    if (!order?.paid_at) return json({ error: 'Tracking link is unavailable.' }, 404, privateOrderHeaders);
    let items = [];
    try { items = JSON.parse(order.items_json || '[]'); } catch {}
    const destinationCity = [order.shipping_city, order.shipping_state].filter(Boolean).join(', ');
    const normalizedFulfillment = String(order.fulfillment_status || 'pending').trim().toLowerCase();
    return json({
      orderId: order.id,
      paymentStatus: order.status,
      fulfillmentStatus: FULFILLMENT_STATUSES.has(normalizedFulfillment) ? normalizedFulfillment : 'pending',
      paidAt: order.paid_at,
      updatedAt: order.updated_at || order.paid_at,
      destinationCity,
      items,
      subtotal: Number(((order.subtotal_paise || 0) / 100).toFixed(2)),
      shipping: Number(((order.shipping_paise || 0) / 100).toFixed(2)),
      total: Number(((order.total_paise || 0) / 100).toFixed(2)),
      currency: order.currency || 'INR'
    }, 200, { ...privateOrderHeaders, Pragma: 'no-cache', Expires: '0' });
  }

  if (path.startsWith('/api/orders/') && request.method === 'GET') {
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const reqOrderId = decodeURIComponent(path.slice('/api/orders/'.length));
    const orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(reqOrderId).first();
    if (!(await canAccessOrder(request, env, user, orderRow))) return json({ error: 'Order not found.' }, 404, privateOrderHeaders);
    return json({
      order: formatOrder(orderRow),
      trackingToken: orderRow.paid_at ? await orderToken(env, orderRow.id, 'tracking') : null
    }, 200, privateOrderHeaders);
  }

  // ── Admin: Orders & Fulfillment Management ──
  if (path.startsWith('/api/admin/orders/') && path.endsWith('/resend-email') && request.method === 'POST') {
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const orderId = decodeURIComponent(path.slice('/api/admin/orders/'.length, -'/resend-email'.length));
    const order = await env.DB.prepare('SELECT id, status FROM orders WHERE id = ?').bind(orderId).first();
    if (!order) return json({ error: 'Order not found.' }, 404);
    if (order.status !== 'paid') return json({ error: 'Confirmation emails are available for paid orders only.' }, 400);
    await env.DB.prepare("INSERT INTO order_notification_email (id, order_id, kind) VALUES (?, ?, 'confirmation')").bind(crypto.randomUUID(), orderId).run();
    return json({ queued: true }, 202);
  }
  if (path === '/api/admin/orders' && request.method === 'GET') {
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const rows = await env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all();
    const events = await env.DB.prepare('SELECT id, event_id, order_id, rzp_order_id, rzp_payment_id, event_type, source, processed_at FROM payment_events ORDER BY processed_at DESC LIMIT 100').all();
    const formatted = await Promise.all((rows.results || []).map(async row => ({
      ...formatOrder(row),
      trackingToken: row.paid_at ? await orderToken(env, row.id, 'tracking') : null
    })));
    let totalRevenue = 0, paidCount = 0, createdCount = 0, failedCount = 0, pendingFulfillmentCount = 0;
    const productTotals = new Map();
    for (const o of formatted) {
      if (o.status === 'paid') {
        paidCount++;
        totalRevenue += Number(o.total || 0);
        if (['pending', 'packed'].includes(o.fulfillmentStatus)) pendingFulfillmentCount++;
        for (const it of (o.items || [])) {
          const key = it.name || it.productId || 'Coffee';
          const prev = productTotals.get(key) || { name: key, qty: 0, revenue: 0 };
          prev.qty += Number(it.qty || 1);
          prev.revenue += Number(it.price || 0) * Number(it.qty || 1);
          productTotals.set(key, prev);
        }
      } else if (o.status === 'failed') {
        failedCount++;
      } else if (o.status === 'created' || o.status === 'attempted') {
        createdCount++;
      }
    }
    const topProducts = Array.from(productTotals.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    return json({
      orders: formatted,
      paymentEvents: events.results || [],
      summary: {
        totalOrders: formatted.length,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        paidCount,
        createdCount,
        failedCount,
        pendingFulfillmentCount,
        avgOrderValue: paidCount ? Number((totalRevenue / paidCount).toFixed(2)) : 0,
        topProducts
      }
    });
  }

  // ── Store Config (Payment Mode + Shipping Thresholds) ──
  if (path === '/api/store-config' && request.method === 'GET') {
    let cfg = { ...DEFAULT_STORE_CONFIG };
    if (env.DB?.prepare) {
      const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key = 'store_config'").first();
      if (row?.value) {
        try { cfg = { ...cfg, ...JSON.parse(row.value) }; } catch {}
      }
    }
    const keyId = env.RAZORPAY_KEY_ID || '';
    const razorpayMode = !keyId || keyId.includes('DemoKey') ? 'sandbox_mock' : (keyId.startsWith('rzp_live_') ? 'live' : 'test');
    return json({
      ...cfg,
      razorpayMode,
      razorpayKeyId: keyId ? (keyId.slice(0, 14) + '…') : 'Not configured'
    });
  }

  if (path === '/api/admin/store-config') {
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Store settings unavailable.' }, 503);
    if (request.method === 'GET') {
      const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key = 'store_config'").first();
      const cfg = { ...DEFAULT_STORE_CONFIG, ...(row?.value ? JSON.parse(row.value) : {}) };
      const keyId = env.RAZORPAY_KEY_ID || '';
      const razorpayMode = !keyId || keyId.includes('DemoKey') ? 'sandbox_mock' : (keyId.startsWith('rzp_live_') ? 'live' : 'test');
      return json({
        ...cfg,
        razorpayMode,
        razorpayKeyId: keyId || 'rzp_test_PulpoffeDemoKey',
        webhookConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET)
      });
    }
    if (request.method !== 'PATCH') return json({ error: 'This action is not supported.' }, 405);
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const v = payload.value || {};
    const threshold = Number(v.freeShippingThreshold);
    const fee = Number(v.shippingFee);
    const supportNote = typeof v.supportNote === 'string' ? v.supportNote.trim().slice(0, 300) : '';
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100000) {
      return json({ error: 'Enter a valid free shipping threshold (0 to 100,000).' }, 400);
    }
    if (!Number.isFinite(fee) || fee < 0 || fee > 5000) {
      return json({ error: 'Enter a valid delivery fee (0 to 5,000).' }, 400);
    }
    const nextCfg = { freeShippingThreshold: Math.round(threshold), shippingFee: Math.round(fee), supportNote };
    await env.DB.prepare(
      "INSERT INTO site_settings (key, value, updated_at) VALUES ('store_config', ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at"
    ).bind(JSON.stringify(nextCfg), new Date().toISOString()).run();
    return json(nextCfg);
  }

  if (path.startsWith('/api/admin/orders/') && request.method === 'PATCH') {
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);
    if (!sameOrigin(request)) return json({ error: 'This request could not be verified.' }, 403);
    if (!env.DB?.prepare) return json({ error: 'Order service unavailable.' }, 503);
    const reqOrderId = decodeURIComponent(path.slice('/api/admin/orders/'.length));
    const payload = await readBody(request);
    if (payload.error) return payload.error;
    const nextFulfillment = String(payload.value?.fulfillmentStatus || '').trim().toLowerCase();
    if (!FULFILLMENT_STATUSES.has(nextFulfillment)) {
      return json({ error: 'Choose a valid fulfillment status.' }, 400);
    }
    const existing = await env.DB.prepare('SELECT id FROM orders WHERE id = ?').bind(reqOrderId).first();
    if (!existing) return json({ error: 'Order not found.' }, 404);
    const now = new Date().toISOString();
    await env.DB.prepare('UPDATE orders SET fulfillment_status = ?, updated_at = ? WHERE id = ?').bind(nextFulfillment, now, reqOrderId).run();
    return json({ orderId: reqOrderId, fulfillmentStatus: nextFulfillment, updatedAt: now });
  }

  if (path === '/api/contact-settings' && request.method === 'GET') {
    if (!env.DB?.prepare) return json(DEFAULT_CONTACT);
    const row = await env.DB.prepare('SELECT value FROM site_settings WHERE key = ?').bind('contact').first();
    const contact = row ? JSON.parse(row.value) : DEFAULT_CONTACT;
    return json(contact.published ? contact : DEFAULT_CONTACT);
  }

  if (path === '/api/admin/contact-settings') {
    if (!user) return json({ error:'Sign in to continue.' }, 401);
    if (user.role !== 'admin') return json({ error:'Administrator access is required.' }, 403);
    if (!env.DB?.prepare) return json({ error:'Contact settings are temporarily unavailable.' }, 503);
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT value FROM site_settings WHERE key = ?').bind('contact').first();
      return json(row ? JSON.parse(row.value) : DEFAULT_CONTACT);
    }
    if (request.method !== 'PATCH') return json({ error:'This action is not supported.' }, 405);
    if (!sameOrigin(request)) return json({ error:'This request could not be verified. Reload the page and try again.' }, 403);
    const payload = await readBody(request); if (payload.error) return payload.error;
    const value = payload.value;
    const contact = { email:typeof value.email==='string'?value.email.trim():'', phone:typeof value.phone==='string'?value.phone.trim():'', address:typeof value.address==='string'?value.address.trim():'', published:value.published===true };
    if (contact.email && (contact.email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email))) return json({error:'Enter a valid business email address.'},400);
    if (contact.phone && !/^[+()\d\s.\-]{7,40}$/.test(contact.phone)) return json({error:'Enter a valid business phone number.'},400);
    if (contact.address.length>500) return json({error:'Keep the business address within 500 characters.'},400);
    const domain = contact.email.split('@')[1]?.toLowerCase()||'';
    const reserved = /\.(example|invalid|test|localhost)$/.test(domain)||['example.com','example.org','example.net'].some(x=>domain===x||domain.endsWith('.'+x));
    const digits = contact.phone.replace(/\D/g,'');
    if (contact.published && (!contact.email&&!contact.phone || reserved || (contact.phone && (/^0+$/.test(digits)||/^910+$/.test(digits))))) {
      return json({error:'Replace sample contact details with your business contact information before publishing.'},400);
    }
    await env.DB.prepare('INSERT INTO site_settings (key,value,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at').bind('contact',JSON.stringify(contact),new Date().toISOString()).run();
    return json(contact);
  }

  const adminRoute = path === '/api/admin/enquiries' || path.startsWith('/api/admin/enquiries/');
  const enquiryRoute = path === '/api/enquiries';
  if (!adminRoute && !enquiryRoute) return json({ error: 'Not found.' }, 404);
  if (!env.DB?.prepare) return json({ error: 'Enquiries are temporarily unavailable. Please try again shortly.' }, 503);

  if (request.method === 'GET') {
    if (!user) return json({ error: 'Sign in to continue.' }, 401);
    if (adminRoute && user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);
    if (path !== '/api/enquiries' && path !== '/api/admin/enquiries') return json({ error: 'Not found.' }, 404);
    const query = adminRoute
      ? env.DB.prepare(`SELECT ${ADMIN_FIELDS} FROM enquiries ORDER BY created_at DESC, id DESC`)
      : env.DB.prepare(`SELECT ${CUSTOMER_FIELDS} FROM enquiries WHERE user_id = ? OR LOWER(account_email) = LOWER(?) ORDER BY created_at DESC, id DESC LIMIT 100`).bind(user.id, user.email);
    const result = await query.all();
    return json({ enquiries: result.results || [] });
  }

  if (!sameOrigin(request)) return json({ error: 'This request could not be verified. Reload the page and try again.' }, 403);

  if (path === '/api/enquiries' && request.method === 'POST') {
    const payload = await readBody(request); if (payload.error) return payload.error;
    const validation = validateEnquiry(payload.value); if (validation.error) return json({ error: validation.error }, 400);
    const item = validation.item;
    const senderEmail = user?.email || item.email;
    const senderUserId = user?.id || `guest:${item.email.toLowerCase()}`;
    const since = new Date(Date.now() - 3600000).toISOString();
    const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM enquiries WHERE LOWER(account_email) = LOWER(?) AND created_at > ?').bind(senderEmail, since).first();
    if (Number(count?.count) >= 20) return json({ error: 'You have sent several enquiries recently. Please try again later.' }, 429);
    const id = crypto.randomUUID(), now = new Date().toISOString();
    await env.DB.prepare('INSERT INTO enquiries (id,user_id,account_email,type,name,email,company,phone,interest,volume,message,consent,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, senderUserId, senderEmail, item.type, item.name, item.email, item.company, item.phone, item.interest, item.volume, item.message, 1, 'new', now, now).run();
    return json({ id, status: 'new', createdAt: now }, 201);
  }

  if (!user) return json({ error: 'Sign in to continue.' }, 401);
  if (adminRoute && user.role !== 'admin') return json({ error: 'Administrator access is required.' }, 403);

  if (adminRoute && request.method === 'PATCH') {
    const id = path.slice('/api/admin/enquiries/'.length);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return json({ error: 'Not found.' }, 404);
    const payload = await readBody(request); if (payload.error) return payload.error;
    if (!STATUS_VALUES.has(payload.value.status)) return json({ error: 'Choose a valid enquiry status.' }, 400);
    const existing = await env.DB.prepare('SELECT id FROM enquiries WHERE id = ?').bind(id).first();
    if (!existing) return json({ error: 'Not found.' }, 404);
    const now = new Date().toISOString();
    await env.DB.prepare('UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?').bind(payload.value.status, now, id).run();
    return json({ id, status: payload.value.status, updatedAt: now });
  }

  return json({ error: 'This action is not supported.' }, 405);
}

function staticResponse(request, path) {
  let key = path === '/' ? '/index.html' : path;
  if (!key.includes('.') && !key.endsWith('/')) key += '.html';
  const asset = typeof STATIC_ASSETS !== 'undefined' ? STATIC_ASSETS[key] : null;
  if (!asset) return new Response('Page not found.', { status: 404, headers: SECURITY_HEADERS });
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed.', { status: 405, headers: SECURITY_HEADERS });
  const binary = atob(asset.body), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Response(request.method === 'HEAD' ? null : bytes, {
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': asset.type,
      'Cache-Control': key.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache'
    }
  });
}

export default {
  async fetch(request, env = {}) {
    try {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/')) return await api(request, env, path);
      return staticResponse(request, path);
    } catch {
      return json({ error: 'We could not complete that request. Please try again.' }, 500);
    }
  }
};
