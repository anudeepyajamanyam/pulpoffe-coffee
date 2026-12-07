import mysql from 'mysql2/promise';

export function productMysqlOptions(env = process.env) {
  const { PRODUCT_DB_HOST = '127.0.0.1', PRODUCT_DB_PORT = '3306', PRODUCT_DB_NAME, PRODUCT_DB_USER, PRODUCT_DB_PASSWORD } = env;
  const port = Number(PRODUCT_DB_PORT);
  if (!PRODUCT_DB_NAME || !PRODUCT_DB_USER || !PRODUCT_DB_PASSWORD || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Configure PRODUCT_DB_NAME, PRODUCT_DB_USER and PRODUCT_DB_PASSWORD before enabling MySQL products.');
  }
  return { host: PRODUCT_DB_HOST, port, database: PRODUCT_DB_NAME, user: PRODUCT_DB_USER, password: PRODUCT_DB_PASSWORD, decimalNumbers: true, charset: 'utf8mb4', connectTimeout: 10000 };
}

export async function createProductDb(env = process.env) {
  const pool = mysql.createPool({ ...productMysqlOptions(env), connectionLimit: 5 });
  try {
    // Fail closed if the data has not been explicitly migrated.
    const [rows] = await pool.query("SELECT marker_value FROM pulpoffe_product_migration WHERE marker_key = 'complete'");
    if (rows.length !== 1 || rows[0].marker_value !== '1') throw new Error('Product migration is not complete.');
    await pool.query('SELECT id, category, name, note, pack, price, image, images_json, details_json, sort_index FROM products LIMIT 0');
  } catch (error) {
    await pool.end();
    throw error;
  }
  return {
    async close() { await pool.end(); },
    prepare(sql) {
      const querySql = sql.replace(/ORDER BY rowid\b/i, 'ORDER BY sort_index');
      let args = [];
      const stmt = {
        bind(...values) { args = values; return stmt; },
        async first() { const [rows] = await pool.execute(querySql, args); return rows[0] || null; },
        async all() { const [rows] = await pool.execute(querySql, args); return { results: rows }; },
        async run() { const [result] = await pool.execute(querySql, args); return { success: true, meta: { changes: result.affectedRows } }; }
      };
      return stmt;
    }
  };
}
