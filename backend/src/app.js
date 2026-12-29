const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { checkConnection } = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const branchRoutes = require('./routes/branches.routes');
const doctorRoutes = require('./routes/doctors.routes');
const patientRoutes = require('./routes/patients.routes');
const appointmentRoutes = require('./routes/appointments.routes');
const queueRoutes = require('./routes/queue.routes');
const diagnosticRoutes = require('./routes/diagnostics.routes');
const billingRoutes = require('./routes/billing.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const auditRoutes = require('./routes/audit.routes');
const notificationRoutes = require('./routes/notifications.routes');
const portalRoutes = require('./routes/portal.routes');

const app = express();

// Trust Render's reverse proxy so express-rate-limit reads real client IPs
app.set('trust proxy', 1);

const allowedOrigins = [
  ...String(env.frontendUrl || '')
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / health checks with no Origin header
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(clean)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/api/health', async (req, res) => {
  try {
    const db = await checkConnection();
    const { query } = require('./config/db');
    const tablesRes = await query(
      `SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`
    );
    res.json({
      status: 'ok',
      service: 'MedCore Centralized Healthcare API',
      database: db.db,
      tables_count: tablesRes.rows[0].count,
      bootstrap: req.app.locals.dbBootstrap || null,
      server_time: db.now,
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      service: 'MedCore Centralized Healthcare API',
      database_error: err.message,
      bootstrap: req.app.locals.dbBootstrap || null,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/diagnostics', diagnosticRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/portal', portalRoutes);

app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

module.exports = app;

