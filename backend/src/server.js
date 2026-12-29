const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { checkConnection } = require('./config/db');
const { initDb } = require('./db/init');
const { seed } = require('./db/seed');

const server = http.createServer(app);
app.locals.dbBootstrap = { ready: false, error: null, updated_at: new Date().toISOString() };

async function bootstrapDatabase() {
  try {
    const info = await checkConnection();
    console.log(`✅ Connected to PostgreSQL database "${info.db}"`);
    await initDb();
    await seed();
    app.locals.dbBootstrap = {
      ready: true,
      error: null,
      database: info.db,
      updated_at: new Date().toISOString(),
    };
    console.log('✅ Database schema and seed data are ready.');
  } catch (err) {
    app.locals.dbBootstrap = {
      ready: false,
      error: `${err.code || 'ERR'}: ${err.message}`,
      updated_at: new Date().toISOString(),
    };
    console.error('❌ PostgreSQL bootstrap failed:', err.code || '', err.message);
    if (err.detail) console.error('   Detail:', err.detail);
  }
}

server.listen(env.port, async () => {
  console.log(`\n🚀 MedCore Healthcare API running on http://localhost:${env.port}`);
  await bootstrapDatabase();
});
