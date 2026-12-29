const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function initDb() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  console.log('[DB Init] Applying PostgreSQL schema...');
  await pool.query(sql);
  console.log('[DB Init] Schema applied successfully.');
}

if (require.main === module) {
  initDb()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DB Init] Failed:', err.message);
      process.exit(1);
    });
}

module.exports = { initDb };

