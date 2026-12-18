const mysql = require('mysql2/promise');
const config = require('./index');

// A connection pool re-uses connections; every query below uses "?" placeholders
// (prepared parameters), which is what prevents SQL injection.
const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,      // DATE columns come back as 'YYYY-MM-DD' strings
  charset: 'utf8mb4'
});

async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, withTransaction };
