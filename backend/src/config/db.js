const { Pool } = require('pg');
const env = require('./env');

const isLocalDb =
  /localhost|127\.0\.0\.1/.test(env.databaseUrl) && process.env.PGSSL !== 'true';

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  // Render & cloud PostgreSQL require SSL; local dev uses plain TCP
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err.message);
});

async function query(text, params) {
  return pool.query(text, params);
}

async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function checkConnection() {
  const res = await pool.query('SELECT NOW() AS now, current_database() AS db');
  return res.rows[0];
}

module.exports = { pool, query, withTransaction, checkConnection };
