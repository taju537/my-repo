const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');

function signToken(user, extraClaims = {}) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      branch_id: user.branch_id,
      portal: extraClaims.portal || user.role,
      admin_verified: Boolean(extraClaims.admin_verified),
    },
    env.jwtSecret,
    { expiresIn: extraClaims.expiresIn || env.jwtExpiresIn }
  );
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : req.query.token || null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.branch_id, u.is_active,
              b.name AS branch_name, b.code AS branch_code
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE u.id = $1`,
      [decoded.sub]
    );

    if (result.rowCount === 0 || !result.rows[0].is_active) {
      return res.status(401).json({ error: 'Invalid or deactivated account' });
    }

    req.user = {
      ...result.rows[0],
      portal: decoded.portal || result.rows[0].role,
      admin_verified: Boolean(decoded.admin_verified),
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

/**
 * Strict 3-role RBAC:
 * - Admin (with verified Admin Security Key) can access Admin, Doctor & Patient resources.
 * - Doctor can only access Doctor & permitted clinical resources.
 * - Patient can only access their own Patient resources.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Admin has universal access ONLY when authenticated through the high-security Admin portal
    if (req.user.role === 'admin' && !req.user.admin_verified) {
      return res.status(403).json({
        error: 'High-security Admin verification required. Please sign in through the Admin portal.',
        code: 'ADMIN_MFA_REQUIRED',
      });
    }

    if (req.user.role === 'admin' || allowedRoles.includes(req.user.role)) {
      return next();
    }

    return res.status(403).json({
      error: `Access denied. This resource is restricted to: ${allowedRoles.join(', ')}`,
    });
  };
}

module.exports = { signToken, authenticate, authorize };
