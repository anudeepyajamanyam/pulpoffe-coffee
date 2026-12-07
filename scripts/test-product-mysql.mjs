import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import { createProductDb, productMysqlOptions } from '../product-mysql.mjs';
import worker from '../worker/index.mjs';

if (process.env.PRODUCT_DB_NAME !== 'pulpoffe_test') throw new Error('Use only the disposable pulpoffe_test database.');
const connection = await mysql.createConnection(productMysqlOptions());
const [existing] = await connection.query('SHOW TABLES');
if (existing.length) { await connection.end(); throw new Error('Test database must be empty.'); }
const dir = mkdtempSync(join(tmpdir(), 'pulpoffe-products-'));
const path = join(dir, 'source.sqlite');
const sqlite = new DatabaseSync(path);
let store;
try {
  sqlite.exec("CREATE TABLE products (id TEXT PRIMARY KEY, category TEXT, name TEXT, note TEXT, pack TEXT, price REAL, image TEXT, images_json TEXT, details_json TEXT)");
  sqlite.prepare('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('coffee', 'gold', 'Coffee', 'note', '100g', 246, 'media/a.webp', '["media/a.webp"]', '{"prices":{"200g":400}}');
  const migrate = () => spawnSync(process.execPath, ['scripts/migrate-products-to-mysql.mjs', path], { encoding: 'utf8', env: process.env });
  let result = migrate();
  assert.equal(result.status, 0, result.stderr);
  result = migrate();
  assert.equal(result.status, 1, 'Repeat migration must refuse to overwrite.');
  store = await createProductDb();
  const product = await store.prepare('SELECT id, category AS `group`, name, note, pack, price, image, images_json, details_json FROM products ORDER BY rowid').all();
  assert.equal(product.results[0].name, 'Coffee');
  assert.equal(product.results[0].price, 246);
  assert.equal(product.results[0].group, 'gold');
  assert.equal(JSON.parse(product.results[0].details_json).prices['200g'], 400);
  const updated = await store.prepare('UPDATE products SET name=? WHERE id=?').bind('Updated', 'coffee').run();
  assert.equal(updated.meta.changes, 1);
  assert.equal((await store.prepare('SELECT id, name, price, details_json FROM products WHERE id = ?').bind('coffee').first()).name, 'Updated');
  const sqliteAdapter = { prepare(sql) {
    const statement = sqlite.prepare(sql);
    let args = [];
    const query = {
      bind(...values) { args = values; return query; },
      async first() { return statement.get(...args) || null; },
      async all() { return { results: statement.all(...args) }; },
      async run() { const result = statement.run(...args); return { meta: { changes: Number(result.changes) } }; }
    };
    return query;
  } };
  const response = await worker.fetch(new Request('http://localhost/api/products'), { DB: sqliteAdapter, PRODUCT_DB: store, ENABLE_DEMO_ACCOUNTS: '0' }, {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).products[0].name, 'Updated');
  console.log('Product import, repeat protection, storefront read, admin update and checkout lookup passed.');
} finally {
  if (store) await store.close();
  sqlite.close();
  await connection.query('DROP TABLE IF EXISTS pulpoffe_product_migration');
  await connection.query('DROP TABLE IF EXISTS products');
  await connection.end();
  rmSync(dir, { recursive: true, force: true });
}
