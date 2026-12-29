const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const env = require('../config/env');
const { query, withTransaction } = require('../config/db');
const { signToken, authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');

const router = express.Router();

// Stricter rate limit for high-security Admin authentication
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: {
    error: 'Too many Admin login attempts. Please wait 15 minutes before trying again.',
    code: 'RATE_LIMITED',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
  security_code: z.string().min(4, 'Admin security code is required'),
});

const registerPatientSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  password: z.string().min(6).max(100),
  branch_id: z.string().uuid().optional(),
  date_of_birth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  blood_group: z.string().max(10).optional(),
});

function timingSafeMatch(input, expected) {
  const a = Buffer.from(String(input || '').trim());
  const b = Buffer.from(String(expected || '').trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function buildUserSession(user, extraClaims = {}) {
  let patientProfile = null;
  if (user.role === 'patient') {
    const pRes = await query('SELECT id, patient_code FROM patients WHERE user_id = $1', [user.id]);
    patientProfile = pRes.rows[0] || null;
  }

  let doctorProfile = null;
  if (user.role === 'doctor') {
    const dRes = await query('SELECT id, doctor_code, specialty FROM doctors WHERE user_id = $1', [user.id]);
    doctorProfile = dRes.rows[0] || null;
  }

  const token = signToken(user, extraClaims);
  return {
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      branch_id: user.branch_id,
      branch_name: user.branch_name,
      branch_code: user.branch_code,
      portal: extraClaims.portal || user.role,
      admin_verified: Boolean(extraClaims.admin_verified),
      patient_id: patientProfile?.id || null,
      patient_code: patientProfile?.patient_code || null,
      doctor_id: doctorProfile?.id || null,
      doctor_specialty: doctorProfile?.specialty || null,
    },
  };
}

// 1. PATIENT PORTAL LOGIN (strictly accepts patient accounts only)
router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await query(
      `SELECT u.*, b.name AS branch_name, b.code AS branch_code
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    if (result.rowCount === 0) throw httpError(401, 'Invalid email or password');
    const user = result.rows[0];
    if (!user.is_active) throw httpError(403, 'Your account has been deactivated');

    if (user.role !== 'patient') {
      throw httpError(
        403,
        'This login is for Patients only. Please switch to the Doctor or Admin login portal.'
      );
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw httpError(401, 'Invalid email or password');

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
    const session = await buildUserSession(user, { portal: 'patient' });

    await logAudit({
      req,
      actor: user,
      entityType: 'user',
      entityId: user.id,
      action: 'PATIENT_LOGIN',
      reason: 'Authenticated via Patient portal',
    });

    res.json(session);
  } catch (err) {
    next(err);
  }
});

// 2. DOCTOR PORTAL LOGIN (strictly accepts doctor accounts only)
router.post('/doctor/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await query(
      `SELECT u.*, b.name AS branch_name, b.code AS branch_code
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    if (result.rowCount === 0) throw httpError(401, 'Invalid doctor credentials');
    const user = result.rows[0];
    if (!user.is_active) throw httpError(403, 'This doctor account has been deactivated');

    if (user.role !== 'doctor') {
      throw httpError(403, 'Access denied. Only verified Doctor accounts can sign in here.');
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw httpError(401, 'Invalid doctor credentials');

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
    const session = await buildUserSession(user, { portal: 'doctor' });

    await logAudit({
      req,
      actor: user,
      entityType: 'user',
      entityId: user.id,
      action: 'DOCTOR_LOGIN',
      reason: 'Authenticated via Doctor portal',
    });

    res.json(session);
  } catch (err) {
    next(err);
  }
});

// 3. HIGH-SECURITY ADMIN LOGIN (requires Admin role + password + Admin Security Key)
router.post('/admin/login', adminLoginLimiter, validate(adminLoginSchema), async (req, res, next) => {
  try {
    const { email, password, security_code } = req.body;
    const result = await query(
      `SELECT u.*, b.name AS branch_name, b.code AS branch_code
       FROM users u
       LEFT JOIN branches b ON b.id = u.branch_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    const user = result.rows[0] || null;
    const failAudit = async (reason) => {
      await logAudit({
        req,
        actor: user || { id: null, full_name: email, role: 'unknown', branch_id: null },
        entityType: 'user',
        entityId: user?.id || email,
        action: 'ADMIN_LOGIN_FAILED',
        reason,
      });
    };

    if (!user || !user.is_active || user.role !== 'admin') {
      await failAudit('Unauthorized or non-admin account attempted Admin portal login');
      throw httpError(401, 'Invalid Admin credentials or security code');
    }

    const passwordValid = await bcrypt.compare(password, user.password_hash);
    const codeValid = timingSafeMatch(security_code, env.adminSecurityCode);

    if (!passwordValid || !codeValid) {
      await failAudit(!passwordValid ? 'Wrong Admin password' : 'Invalid Admin Security Key');
      throw httpError(401, 'Invalid Admin credentials or security code');
    }

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
    // Shorter 4h session lifetime for high-security Admin sessions
    const session = await buildUserSession(user, {
      portal: 'admin',
      admin_verified: true,
      expiresIn: '4h',
    });

    await logAudit({
      req,
      actor: user,
      entityType: 'user',
      entityId: user.id,
      action: 'ADMIN_LOGIN_VERIFIED',
      reason: 'Authenticated via high-security Admin portal with security key',
    });

    res.json(session);
  } catch (err) {
    next(err);
  }
});

// Patient self-service registration
router.post('/register', validate(registerPatientSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const passwordHash = await bcrypt.hash(data.password, 10);

    const created = await withTransaction(async (client) => {
      const branchId =
        data.branch_id ||
        (await client.query('SELECT id FROM branches WHERE is_active = TRUE ORDER BY created_at LIMIT 1')).rows[0]?.id ||
        null;

      const userRes = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, branch_id)
         VALUES ($1, $2, $3, $4, 'patient', $5)
         RETURNING id, full_name, email, phone, role, branch_id`,
        [data.full_name, data.email.toLowerCase(), data.phone, passwordHash, branchId]
      );
      const user = userRes.rows[0];

      const existingPatient = await client.query(
        'SELECT id, patient_code FROM patients WHERE phone = $1 AND user_id IS NULL LIMIT 1',
        [data.phone]
      );

      let patient;
      if (existingPatient.rowCount > 0) {
        const linked = await client.query(
          `UPDATE patients SET user_id = $1, email = COALESCE(email, $2), version = version + 1
           WHERE id = $3 RETURNING id, patient_code`,
          [user.id, data.email.toLowerCase(), existingPatient.rows[0].id]
        );
        patient = linked.rows[0];
      } else {
        const pRes = await client.query(
          `INSERT INTO patients (user_id, registered_branch_id, full_name, date_of_birth, gender, blood_group, phone, email)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           RETURNING id, patient_code`,
          [
            user.id,
            branchId,
            data.full_name,
            data.date_of_birth || null,
            data.gender || null,
            data.blood_group || null,
            data.phone,
            data.email.toLowerCase(),
          ]
        );
        patient = pRes.rows[0];
      }

      await logAudit(
        {
          req,
          actor: user,
          branchId,
          entityType: 'patient',
          entityId: patient.id,
          action: 'PATIENT_REGISTER',
          reason: existingPatient.rowCount > 0 ? 'Linked existing unified record' : 'New patient portal registration',
          afterState: { patient_code: patient.patient_code, email: user.email },
        },
        client
      );

      return { user, patient };
    });

    const token = signToken(created.user, { portal: 'patient' });
    res.status(201).json({
      token,
      user: {
        ...created.user,
        portal: 'patient',
        admin_verified: false,
        patient_id: created.patient.id,
        patient_code: created.patient.patient_code,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Current authenticated session
router.get('/me', authenticate, async (req, res, next) => {
  try {
    let patientProfile = null;
    if (req.user.role === 'patient') {
      const pRes = await query('SELECT id, patient_code FROM patients WHERE user_id = $1', [req.user.id]);
      patientProfile = pRes.rows[0] || null;
    }
    let doctorProfile = null;
    if (req.user.role === 'doctor') {
      const dRes = await query('SELECT id, doctor_code, specialty FROM doctors WHERE user_id = $1', [req.user.id]);
      doctorProfile = dRes.rows[0] || null;
    }
    res.json({
      user: {
        ...req.user,
        patient_id: patientProfile?.id || null,
        patient_code: patientProfile?.patient_code || null,
        doctor_id: doctorProfile?.id || null,
        doctor_specialty: doctorProfile?.specialty || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
