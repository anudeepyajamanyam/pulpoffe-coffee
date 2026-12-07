import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, existsSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { startOrderEmailDelivery } from './order-email.mjs';
import { createProductDb } from './product-mysql.mjs';

class SQLiteD1 {
  constructor(database) { this.database = database; }
  prepare(sql) {
    const statement = this.database.prepare(sql);
    let args = [];
    const query = {
      bind(...values) { args = values; return query; },
      async first() { return statement.get(...args) || null; },
      async all() { return { results: statement.all(...args) }; },
      async run() {
        const r = statement.run(...args);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
    };
    return query;
  }
}

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));

// Load .env for local development without overriding existing process.env vars
const envFile = join(root, '.env');
if (existsSync(envFile)) {
  for (const rawLine of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

const production = process.env.NODE_ENV === 'production';
const configuredDataDir = process.env.ORDER_DATA_DIR;
const dataDir = configuredDataDir?.startsWith('~/')
  ? resolve(homedir(), configuredDataDir.slice(2))
  : configuredDataDir || join(root, '.data');
mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(join(dataDir, 'pulpoffe.sqlite'));
db.exec('PRAGMA busy_timeout = 5000');

// Run migrations if needed
if (!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='enquiries'").get()) {
  db.exec(readFileSync(join(root, 'drizzle/0000_enquiries.sql'), 'utf8'));
}
if (!db.prepare("SELECT name FROM sqlite_master WHERE name='products'").get()) {
  db.exec(readFileSync(join(root, 'drizzle/0001_store.sql'), 'utf8'));
}
if (!db.prepare("PRAGMA table_info(products)").all().some(c => c.name === 'image')) {
  db.exec(readFileSync(join(root, 'drizzle/0002_images.sql'), 'utf8'));
}
if (!db.prepare("SELECT name FROM sqlite_master WHERE name='users'").get()) {
  db.exec(readFileSync(join(root, 'drizzle/0003_auth.sql'), 'utf8'));
}
if (!db.prepare("SELECT name FROM sqlite_master WHERE name='orders'").get()) {
  db.exec(readFileSync(join(root, 'drizzle/0004_orders.sql'), 'utf8'));
}
if (!db.prepare("PRAGMA table_info(products)").all().some(c => c.name === 'images_json')) {
  db.exec(readFileSync(join(root, 'drizzle/0005_product_images.sql'), 'utf8'));
}
db.exec(readFileSync(join(root, 'drizzle/0006_order_email.sql'), 'utf8'));
db.exec(readFileSync(join(root, 'drizzle/0007_order_notifications.sql'), 'utf8'));
if (!db.prepare("PRAGMA table_info(products)").all().some(c => c.name === 'details_json')) {
  db.exec(readFileSync(join(root, 'drizzle/0007_product_details.sql'), 'utf8'));
}

const orderKeyFile = join(dataDir, 'order-link-secret');
if (!process.env.ORDER_LINK_SECRET && !existsSync(orderKeyFile)) {
  try {
    writeFileSync(orderKeyFile, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
const orderLinkSecret = process.env.ORDER_LINK_SECRET || readFileSync(orderKeyFile, 'utf8');

// Import worker
const { default: worker, configureProductionAuth } = await import(pathToFileURL(join(root, 'dist/server/index.js')).href);

const env = {
  DB: new SQLiteD1(db),
  PRODUCT_DB: process.env.PRODUCT_DB_ENGINE === 'mysql' ? await createProductDb() : undefined,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS || 'admin@pulpoffe.com',
  ENABLE_DEMO_ACCOUNTS: production ? '0' : '1',
  ADMIN_BOOTSTRAP_EMAIL: process.env.ADMIN_BOOTSTRAP_EMAIL,
  ADMIN_BOOTSTRAP_PASSWORD: process.env.ADMIN_BOOTSTRAP_PASSWORD,
  SIGNING_SECRET: process.env.SIGNING_SECRET || 'pulpoffe-secret-key-32-chars-minimum',
  ORDER_LINK_SECRET: orderLinkSecret,
  REQUIRE_LIVE_PAYMENTS: process.env.REQUIRE_LIVE_PAYMENTS,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || ''
};
if (production) await configureProductionAuth(env);

const port = process.env.PORT || 3000;
const host = process.env.BIND_HOST || '0.0.0.0';
const publicOrigin = process.env.PUBLIC_SITE_ORIGIN ? new URL(process.env.PUBLIC_SITE_ORIGIN).origin : '';
const emailPreview = !production && process.env.ORDER_EMAIL_PREVIEW === '1';
if (process.env.ORDER_EMAIL_DELIVERY !== 'cron') {
  startOrderEmailDelivery(db, {
    dataDir,
    secret: orderLinkSecret,
    publicOrigin: publicOrigin || (emailPreview ? `http://localhost:${port}` : ''),
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.ORDER_EMAIL_FROM,
    smtpUser: process.env.ORDER_SMTP_USER,
    smtpPassword: process.env.ORDER_SMTP_PASSWORD,
    preview: emailPreview
  });
}

const server = createServer(async (req, res) => {
  try {
    if (!production && process.env.ENABLE_LOCAL_CROP === '1' &&
        req.method === 'POST' && req.url === '/api/save-crop' &&
        ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
      let body = '';
      for await (const chunk of req) body += chunk;
      const { filename, base64 } = JSON.parse(body);
      const targetPath = join(root, 'dist', 'media', 'products', filename);
      writeFileSync(targetPath, Buffer.from(base64, 'base64'));
      console.log('Saved crop to:', targetPath);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, path: targetPath }));
      return;
    }

    // Stream video files with HTTP 206 Partial Content
    const cleanUrl = (req.url || '/').split('?')[0];
    if (cleanUrl.endsWith('.mp4') || cleanUrl.endsWith('.webm')) {
      const filePath = join(root, 'dist', cleanUrl);
      if (existsSync(filePath) && statSync(filePath).isFile()) {
        const stat = statSync(filePath);
        const fileSize = stat.size;
        const range = req.headers.range;
        const contentType = cleanUrl.endsWith('.mp4') ? 'video/mp4' : 'video/webm';

        if (range) {
          const parts = range.replace(/bytes=/, "").split("-");
          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
          const chunksize = (end - start) + 1;
          const file = createReadStream(filePath, { start, end });
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunksize,
            'Content-Type': contentType,
          });
          file.pipe(res);
          return;
        } else {
          res.writeHead(200, {
            'Content-Length': fileSize,
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
          });
          createReadStream(filePath).pipe(res);
          return;
        }
      }
    }
    const origin = publicOrigin || `http://${req.headers.host || '127.0.0.1:' + port}`;
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value) headers.set(name, Array.isArray(value) ? value.join(',') : value);
    }

    let data;
    if (!['GET', 'HEAD'].includes(req.method)) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1000000) {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Payload too large' }));
          return;
        }
        chunks.push(chunk);
      }
      data = Buffer.concat(chunks);
    }

    const request = new Request(origin + (req.url || '/'), {
      method: req.method,
      headers,
      ...(data ? { body: data } : {})
    });

    const response = await worker.fetch(request, env, {});
    const respHeaders = Object.fromEntries(response.headers);
    res.writeHead(response.status, respHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error' }));
  }
});

server.listen(port, host, () => {
  console.log(`Pulpoffe dynamic server running on http://${host}:${port}`);
});
