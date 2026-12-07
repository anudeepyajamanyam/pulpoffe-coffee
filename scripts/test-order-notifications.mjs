import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drainOrderEmailQueue } from '../order-email.mjs';

const dir = mkdtempSync(join(tmpdir(), 'pulpoffe-notifications-'));
const db = new DatabaseSync(':memory:');
try {
  db.exec(readFileSync(new URL('../drizzle/0004_orders.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0006_order_email.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0007_order_notifications.sql', import.meta.url), 'utf8'));
  db.prepare(`INSERT INTO orders (id, customer_name, customer_email, customer_phone, shipping_address,
    items_json, subtotal_paise, shipping_paise, total_paise, status, rzp_order_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run('order1', 'Test', 'test@example.com', '123', 'Address', '[]', 10000, 0, 10000, 'created', 'order_demo_test', 'now', 'now');
  db.prepare("UPDATE orders SET status='paid', paid_at='now' WHERE id='order1'").run();
  db.prepare("UPDATE orders SET fulfillment_status='packed' WHERE id='order1'").run();
  db.prepare("UPDATE orders SET fulfillment_status='packed' WHERE id='order1'").run();
  assert.equal(db.prepare('SELECT count(*) AS count FROM order_notification_email').get().count, 1);
  db.prepare("INSERT INTO order_notification_email (id, order_id, kind) VALUES ('resend1', 'order1', 'confirmation')").run();
  const result = await drainOrderEmailQueue(db, { dataDir: dir, secret: 'test-secret', publicOrigin: 'https://example.com', preview: true });
  assert.equal(result.delivered, 3);
  const messages = readdirSync(join(dir, 'order-email-previews')).map(name => JSON.parse(readFileSync(join(dir, 'order-email-previews', name), 'utf8')));
  assert.equal(messages.filter(message => message.subject.includes('packed')).length, 1);
  assert.equal(messages.filter(message => message.subject.includes('confirmed')).length, 2);
  assert(messages.every(message => message.text.includes('order-status.html')));
  console.log('Order notification queue checks passed.');
} finally {
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
