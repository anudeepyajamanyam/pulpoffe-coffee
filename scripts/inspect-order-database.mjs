import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Read-only preflight: report aggregate counts without printing customer data.
const source = process.argv[2];
if (!source || !existsSync(resolve(source))) {
  console.error('Usage: node scripts/inspect-order-database.mjs <existing-sqlite-file>');
  process.exit(1);
}
const db = new DatabaseSync(resolve(source), { readOnly: true });
try {
  const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
  if (integrity !== 'ok') throw new Error('Database integrity check failed.');
  const tables = ['users', 'sessions', 'products', 'portal_accounts', 'site_settings', 'enquiries', 'orders', 'order_items', 'payment_events', 'order_confirmation_email', 'order_notification_email'];
  const present = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(row => row.name));
  const report = { integrity: 'ok', tables: {} };
  for (const table of tables) {
    report.tables[table] = present.has(table) ? db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count : null;
  }
  if (present.has('orders')) {
    report.orderStatuses = db.prepare('SELECT status, COUNT(*) AS count FROM orders GROUP BY status ORDER BY status').all();
  }
  for (const table of ['order_confirmation_email', 'order_notification_email']) {
    if (present.has(table)) {
      report[table] = db.prepare(`SELECT COUNT(*) AS pending FROM "${table}" WHERE sent_at IS NULL`).get();
    }
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  db.close();
}
