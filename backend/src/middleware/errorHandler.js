function errorHandler(err, req, res, next) {
  console.error('[API Error]', err.code || '', err.message);

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.current ? { current: err.current } : {}),
    });
  }

  // PostgreSQL authentication / connection / missing DB errors -> clear 503 guidance
  if (err.code === '28P01') {
    return res.status(503).json({
      error:
        'Database password authentication failed for PostgreSQL user "postgres". Update DATABASE_URL in backend/.env with your local PostgreSQL 18 password (or run "docker compose up -d"), then run "npm run db:setup".',
      code: 'DB_AUTH_FAILED',
    });
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
    return res.status(503).json({
      error:
        'Cannot connect to PostgreSQL on localhost:5432. Start your PostgreSQL service or run "docker compose up -d".',
      code: 'DB_UNREACHABLE',
    });
  }
  if (err.code === '3D000') {
    return res.status(503).json({
      error:
        'Database "medcore_healthcare" does not exist yet. Create it in pgAdmin/psql, then run "npm run db:setup" in backend/.',
      code: 'DB_MISSING',
    });
  }
  if (err.code === '42P01') {
    return res.status(503).json({
      error:
        'Database tables are not initialized yet. Run "npm run db:setup" inside the backend/ folder.',
      code: 'DB_NOT_INITIALIZED',
    });
  }

  if (err.code === '23505') {
    if (err.constraint === 'uq_doctor_active_slot') {
      return res.status(409).json({
        error: 'This doctor slot is already booked. Please choose another available time slot.',
        code: 'SLOT_ALREADY_BOOKED',
      });
    }
    return res.status(409).json({
      error: 'A record with the same unique value already exists.',
      detail: err.detail,
      code: 'DUPLICATE_ENTRY',
    });
  }

  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier or parameter format.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist.' });
  }
  if (err.code === '23514') {
    return res.status(400).json({ error: 'Value violates business constraint.', detail: err.detail });
  }

  return res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
}

function httpError(statusCode, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

module.exports = { errorHandler, httpError };
