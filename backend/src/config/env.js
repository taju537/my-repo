require('dotenv').config();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/medcore_healthcare',
  jwtSecret: process.env.JWT_SECRET || 'medcore_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  adminSecurityCode: process.env.ADMIN_SECURITY_CODE || 'MEDCORE-ADMIN-9042',
};

module.exports = env;
