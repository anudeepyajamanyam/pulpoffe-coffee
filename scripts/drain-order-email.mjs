import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drainOrderEmailQueue } from '../order-email.mjs';

const configuredDir = process.env.ORDER_DATA_DIR || fileURLToPath(new URL('../.data', import.meta.url));
const dataDir = configuredDir.startsWith('~/') ? join(homedir(), configuredDir.slice(2)) : configuredDir;
const dbPath = join(dataDir, 'pulpoffe.sqlite');
const preview = process.env.ORDER_EMAIL_PREVIEW === '1';

if (!preview && !process.env.RESEND_API_KEY && !process.env.ORDER_EMAIL_FROM &&
    !process.env.ORDER_SMTP_USER && !process.env.ORDER_SMTP_PASSWORD) {
  console.log('Order email delivery is waiting for mail provider settings.');
  process.exit(0);
}

try {
  if (!existsSync(dbPath)) throw new Error('Order database is missing from ORDER_DATA_DIR. Start the web app first.');
  const secret = process.env.ORDER_LINK_SECRET || readFileSync(join(dataDir, 'order-link-secret'), 'utf8');
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    const summary = await drainOrderEmailQueue(db, {
      dataDir,
      secret,
      publicOrigin: process.env.PUBLIC_SITE_ORIGIN || (preview ? `http://localhost:${process.env.PORT || 3000}` : ''),
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.ORDER_EMAIL_FROM,
      smtpUser: process.env.ORDER_SMTP_USER,
      smtpPassword: process.env.ORDER_SMTP_PASSWORD,
      preview
    });
    console.log(`Order confirmations: ${summary.delivered} ${preview ? 'previewed' : 'sent'}, ${summary.failed} failed.`);
    if (summary.failed) process.exitCode = 1;
  } finally {
    db.close();
  }
} catch (error) {
  console.error('Order email job failed:', error.message);
  process.exitCode = 1;
}
