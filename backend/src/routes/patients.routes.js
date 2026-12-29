const express = require('express');
const { z } = require('zod');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');

const router = express.Router();

const createPatientSchema = z.object({
  full_name: z.string().min(2).max(120),
  date_of_birth: z.string().optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  blood_group: z.string().max(10).optional().nullable(),
  phone: z.string().min(6).max(30),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  national_id: z.string().max(50).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  emergency_contact_name: z.string().max(120).optional().nullable(),
  emergency_contact_phone: z.string().max(30).optional().nullable(),
  allergies: z.string().max(400).optional().nullable(),
  chronic_conditions: z.string().max(400).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  registered_branch_id: z.string().uuid().optional().nullable(),
});

const updatePatientSchema = createPatientSchema.partial().extend({
  version: z.number().int().positive(),
  edit_reason: z.string().max(300).optional(),
});

router.get(
  '/',
  authenticate,
  authorize('admin', 'doctor'),
  async (req, res, next) => {
    try {
      const search = (req.query.search || '').trim();
      const params = [];
      let where = '';

      if (search) {
        params.push(`%${search}%`);
        where = `WHERE (
          LOWER(p.full_name) LIKE LOWER($1)
          OR LOWER(p.patient_code) LIKE LOWER($1)
          OR p.phone LIKE $1
          OR COALESCE(p.national_id, '') LIKE $1
          OR LOWER(COALESCE(p.email, '')) LIKE LOWER($1)
        )`;
      }

      const result = await query(
        `SELECT p.*,
                b.name AS registered_branch_name,
                b.code AS registered_branch_code,
                (SELECT COUNT(*)::int FROM appointments a WHERE a.patient_id = p.id) AS total_visits,
                (SELECT COUNT(*)::int FROM diagnostic_orders d WHERE d.patient_id = p.id) AS total_tests,
                (SELECT COALESCE(SUM(i.balance_due), 0)::numeric FROM invoices i WHERE i.patient_id = p.id AND i.status NOT IN ('cancelled','refunded')) AS total_due
         FROM patients p
         LEFT JOIN branches b ON b.id = p.registered_branch_id
         ${where}
         ORDER BY p.created_at DESC
         LIMIT 100`,
        params
      );

      res.json({ patients: result.rows });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/check-duplicate',
  authenticate,
  authorize('admin', 'doctor'),
  async (req, res, next) => {
    try {
      const { phone, national_id } = req.query;
      if (!phone && !national_id) return res.json({ matches: [] });

      const result = await query(
        `SELECT p.id, p.patient_code, p.full_name, p.phone, p.national_id, p.gender, b.name AS registered_branch_name
         FROM patients p
         LEFT JOIN branches b ON b.id = p.registered_branch_id
         WHERE ($1::text IS NOT NULL AND p.phone = $1)
            OR ($2::text IS NOT NULL AND p.national_id = $2)`,
        [phone || null, national_id || null]
      );
      res.json({ matches: result.rows });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  authenticate,
  authorize('admin', 'doctor'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const patRes = await query(
        `SELECT p.*, b.name AS registered_branch_name, b.code AS registered_branch_code
         FROM patients p
         LEFT JOIN branches b ON b.id = p.registered_branch_id
         WHERE p.id = $1`,
        [id]
      );
      if (patRes.rowCount === 0) throw httpError(404, 'Patient not found');

      const [appointments, diagnostics, invoices, auditTrail] = await Promise.all([
        query(
          `SELECT a.*, d.full_name AS doctor_name, d.specialty, b.name AS branch_name
           FROM appointments a
           JOIN doctors d ON d.id = a.doctor_id
           JOIN branches b ON b.id = a.branch_id
           WHERE a.patient_id = $1
           ORDER BY a.slot_date DESC, a.slot_time DESC`,
          [id]
        ),
        query(
          `SELECT o.*, t.name AS test_name, t.code AS test_code, t.department, t.normal_range,
                  b.name AS branch_name, u.full_name AS approved_by_name
           FROM diagnostic_orders o
           JOIN diagnostic_tests t ON t.id = o.test_id
           JOIN branches b ON b.id = o.branch_id
           LEFT JOIN users u ON u.id = o.approved_by
           WHERE o.patient_id = $1
           ORDER BY o.created_at DESC`,
          [id]
        ),
        query(
          `SELECT i.*, b.name AS branch_name
           FROM invoices i
           JOIN branches b ON b.id = i.branch_id
           WHERE i.patient_id = $1
           ORDER BY i.created_at DESC`,
          [id]
        ),
        query(
          `SELECT id, actor_name, actor_role, action, reason, before_state, after_state, created_at
           FROM audit_logs
           WHERE entity_type = 'patient' AND entity_id = $1
           ORDER BY created_at DESC LIMIT 20`,
          [id]
        ),
      ]);

      res.json({
        patient: patRes.rows[0],
        appointments: appointments.rows,
        diagnostics: diagnostics.rows,
        invoices: invoices.rows,
        audit_logs: auditTrail.rows,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  authenticate,
  authorize('admin', 'doctor'),
  validate(createPatientSchema),
  async (req, res, next) => {
    try {
      const d = req.body;
      const branchId = d.registered_branch_id || req.user.branch_id || null;

      const result = await query(
        `INSERT INTO patients (
          registered_branch_id, full_name, date_of_birth, gender, blood_group,
          phone, email, national_id, address, emergency_contact_name,
          emergency_contact_phone, allergies, chronic_conditions, notes
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *`,
        [
          branchId, d.full_name, d.date_of_birth || null, d.gender || null, d.blood_group || null,
          d.phone, d.email || null, d.national_id || null, d.address || null,
          d.emergency_contact_name || null, d.emergency_contact_phone || null,
          d.allergies || null, d.chronic_conditions || null, d.notes || null,
        ]
      );

      await logAudit({
        req,
        branchId,
        entityType: 'patient',
        entityId: result.rows[0].id,
        action: 'CREATE_PATIENT',
        reason: 'Unified cross-branch patient registration',
        afterState: { patient_code: result.rows[0].patient_code, full_name: d.full_name, phone: d.phone },
      });

      res.status(201).json({ patient: result.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  authenticate,
  authorize('admin', 'doctor'),
  validate(updatePatientSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { version, edit_reason, ...fields } = req.body;

      const currentRes = await query('SELECT * FROM patients WHERE id = $1', [id]);
      if (currentRes.rowCount === 0) throw httpError(404, 'Patient not found');
      const current = currentRes.rows[0];

      if (current.version !== version) {
        throw httpError(
          409,
          `This patient record was updated by another staff member (latest version is v${current.version}, you were editing v${version}). Reload to review the latest changes before saving.`,
          { code: 'VERSION_CONFLICT', current }
        );
      }

      const allowed = [
        'full_name', 'date_of_birth', 'gender', 'blood_group', 'phone', 'email',
        'national_id', 'address', 'emergency_contact_name', 'emergency_contact_phone',
        'allergies', 'chronic_conditions', 'notes',
      ];

      const setClauses = ['version = version + 1'];
      const values = [];
      for (const key of allowed) {
        if (fields[key] !== undefined) {
          values.push(fields[key] === '' ? null : fields[key]);
          setClauses.push(`${key} = $${values.length}`);
        }
      }

      values.push(id, version);
      const updated = await query(
        `UPDATE patients SET ${setClauses.join(', ')}
         WHERE id = $${values.length - 1} AND version = $${values.length}
         RETURNING *`,
        values
      );

      if (updated.rowCount === 0) {
        throw httpError(409, 'Concurrent update detected. Please reload the record.', {
          code: 'VERSION_CONFLICT',
        });
      }

      const beforeDiff = {};
      const afterDiff = {};
      for (const key of Object.keys(fields)) {
        if (String(current[key] ?? '') !== String(updated.rows[0][key] ?? '')) {
          beforeDiff[key] = current[key];
          afterDiff[key] = updated.rows[0][key];
        }
      }

      await logAudit({
        req,
        branchId: current.registered_branch_id,
        entityType: 'patient',
        entityId: id,
        action: 'UPDATE_PATIENT',
        reason: edit_reason || 'Patient record updated',
        beforeState: beforeDiff,
        afterState: afterDiff,
      });

      res.json({ patient: updated.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

