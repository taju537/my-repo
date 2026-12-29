const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { checkConnection } = require('./config/db');

const server = http.createServer(app);

server.listen(env.port, async () => {
  console.log(`\n🚀 MedCore Healthcare API running on http://localhost:${env.port}`);
  try {
    const info = await checkConnection();
    console.log(`✅ Connected to PostgreSQL database "${info.db}"`);
  } catch (err) {
    console.warn(`⚠️  PostgreSQL not reachable yet: ${err.message}`);
    console.warn('   Run "docker compose up -d" or start your local PostgreSQL 18 service and run "npm run db:setup".\n');
  }
});

