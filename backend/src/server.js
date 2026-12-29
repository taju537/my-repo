const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { checkConnection } = require('./config/db');
const { initDb } = require('./db/init');
const { seed } = require('./db/seed');

const server = http.createServer(app);

async function bootstrapDatabase() {
  try {
    const info = await checkConnection();
    console.log(`✅ Connected to PostgreSQL database "${info.db}"`);
    await initDb();
    await seed();
    console.log('✅ Database schema and seed data are ready.');
  } catch (err) {
    console.warn(`⚠️  PostgreSQL bootstrap skipped: ${err.message}`);
  }
}

server.listen(env.port, async () => {
  console.log(`\n🚀 MedCore Healthcare API running on http://localhost:${env.port}`);
  await bootstrapDatabase();
});
