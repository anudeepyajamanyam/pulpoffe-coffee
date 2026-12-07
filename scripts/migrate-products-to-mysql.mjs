import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import mysql from 'mysql2/promise';
import { productMysqlOptions } from '../product-mysql.mjs';

// Import a consistent snapshot only after pausing product edits. Never merge or
// replace existing target products; repeat imports must be investigated first.
const source = process.argv[2];
if (!source || !existsSync(resolve(source))) {
  console.error('Usage: node scripts/migrate-products-to-mysql.mjs <sqlite-snapshot>');
  process.exit(1);
}
const sqlite = new DatabaseSync(resolve(source), { readOnly: true });
let db;
try {
  if (sqlite.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('SQLite integrity check failed.');
  const rows = sqlite.prepare('SELECT id, category, name, note, pack, price, image, images_json, details_json FROM products ORDER BY rowid').all();
  if (!rows.length) throw new Error('Source has no products; refusing an empty import.');
  db = await mysql.createConnection(productMysqlOptions());
  const [[lock]] = await db.query("SELECT GET_LOCK(CONCAT(DATABASE(), ':pulpoffe_products'), 10) AS acquired");
  if (lock.acquired !== 1) throw new Error('Could not acquire product migration lock.');
  await db.query(`CREATE TABLE IF NOT EXISTS products (
    sort_index BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
    id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
    category VARCHAR(191) NOT NULL, name VARCHAR(255) NOT NULL, note TEXT NOT NULL,
    pack VARCHAR(255) NOT NULL, price DOUBLE, image MEDIUMTEXT,
    images_json MEDIUMTEXT NOT NULL, details_json MEDIUMTEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await db.query(`CREATE TABLE IF NOT EXISTS pulpoffe_product_migration (
    marker_key VARCHAR(64) PRIMARY KEY, marker_value VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await db.beginTransaction();
  const [[count]] = await db.query('SELECT COUNT(*) AS count FROM products');
  const [markers] = await db.query('SELECT marker_key FROM pulpoffe_product_migration');
  if (Number(count.count) || markers.length) throw new Error('Target is not empty; refusing to overwrite products.');
  for (const row of rows) {
    await db.execute('INSERT INTO products (id,category,name,note,pack,price,image,images_json,details_json) VALUES (?,?,?,?,?,?,?,?,?)',
      [row.id, row.category, row.name, row.note, row.pack, row.price, row.image, row.images_json, row.details_json]);
  }
  const [[imported]] = await db.query('SELECT COUNT(*) AS count FROM products');
  if (Number(imported.count) !== rows.length) throw new Error('Product count mismatch.');
  const [saved] = await db.query('SELECT id, category, name, note, pack, price, image, images_json, details_json FROM products ORDER BY sort_index');
  const fields = ['id', 'category', 'name', 'note', 'pack', 'price', 'image', 'images_json', 'details_json'];
  for (let index = 0; index < rows.length; index++) {
    for (const field of fields) {
      if (rows[index][field] !== saved[index][field]) throw new Error(`Imported product data does not match in column ${field}.`);
    }
  }
  await db.execute('INSERT INTO pulpoffe_product_migration (marker_key, marker_value) VALUES (?, ?)', ['complete', '1']);
  await db.commit();
  console.log(`Imported ${rows.length} products. Verify the rows before enabling PRODUCT_DB_ENGINE=mysql.`);
} catch (error) {
  if (db) await db.rollback().catch(() => {});
  console.error(`Product migration failed (${error.code || error.message}).`);
  process.exitCode = 1;
} finally {
  if (db) await db.end();
  sqlite.close();
}
