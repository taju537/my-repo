const express = require('express');
const { z } = require('zod');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');

const router = express.Router();

const createBranchSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  city: z.string().min(2).max(80),
  address: z.string().min(4),
  phone: z.string().min(6).max(30),
  email: z.string().email().optional().or(z.literal('')),
  opening_hours: z.string().max(80).optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const result = await query(`
      SELECT b.*,
             (SELECT COUNT(*)::int FROM doctors d WHERE d.branch_id = b.id) AS doctor_count,
             (SELECT COUNT(*)::int FROM appointments a WHERE a.branch_id = b.id AND a.slot_date = CURRENT_DATE AND a.status NOT IN ('cancelled','rescheduled')) AS today_appointments
      FROM branches b
      WHERE b.is_active = TRUE
      ORDER BY b.created_at ASC
    `);
    res.json({ branches: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('admin'), validate(createBranchSchema), async (req, res, next) => {
  try {
    const d = req.body;
    const result = await query(
      `INSERT INTO branches (code, name, city, address, phone, email, opening_hours)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [d.code.toUpperCase(), d.name, d.city, d.address, d.phone, d.email || null, d.opening_hours || '08:00 AM - 10:00 PM']
    );
    await logAudit({
      req,
      branchId: result.rows[0].id,
      entityType: 'branch',
      entityId: result.rows[0].id,
      action: 'CREATE_BRANCH',
      afterState: result.rows[0],
    });
    res.status(201).json({ branch: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

