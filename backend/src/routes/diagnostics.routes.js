const express = require('express');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');
const { emitLiveEvent } = require('../services/queueEvents');

const router = express.Router();

router.get('/tests', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM diagnostic_tests WHERE is_active = TRUE ORDER BY department, name');
    res.json({ tests: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/orders', authenticate, async (req, res, next) => {
  try {
    const { branch_id, status, patient_id, search } = req.query;
    const conditions = [];
    const params = [];

    if (req.user.role === 'patient') {
      params.push(req.user.id);
      conditions.push(`p.user_id = $${params.length}`);
    }
    if (branch_id) {
      params.push(branch_id);
      conditions.push(`o.branch_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }
    if (patient_id) {
      params.push(patient_id);
      conditions.push(`o.patient_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(LOWER(o.order_code) LIKE LOWER($${params.length}) OR LOWER(p.full_name) LIKE LOWER($${params.length}) OR LOWER(t.name) LIKE LOWER($${params.length}))`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT o.*,
              t.code AS test_code, t.name AS test_name, t.department, t.sample_type,
              t.price AS test_price, t.turnaround_hours, t.normal_range, t.unit,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.gender, p.date_of_birth,
              b.name AS branch_name, b.code AS branch_code,
              d.full_name AS ordered_by_doctor_name,
              u_col.full_name AS collected_by_name,
              u_pro.full_name AS processed_by_name,
              u_app.full_name AS approved_by_name
       FROM diagnostic_orders o
       JOIN diagnostic_tests t ON t.id = o.test_id
       JOIN patients p ON p.id = o.patient_id
       JOIN branches b ON b.id = o.branch_id
       LEFT JOIN doctors d ON d.id = o.ordered_by_doctor_id
       LEFT JOIN users u_col ON u_col.id = o.collected_by
       LEFT JOIN users u_pro ON u_pro.id = o.processed_by
       LEFT JOIN users u_app ON u_app.id = o.approved_by
       ${where}
       ORDER BY
         CASE o.priority WHEN 'stat' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END,
         o.created_at DESC
       LIMIT 150`,
      params
    );

    res.json({ orders: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const ordRes = await query(
      `SELECT o.*,
              t.code AS test_code, t.name AS test_name, t.department, t.sample_type,
              t.price AS test_price, t.normal_range, t.unit,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.gender, p.date_of_birth, p.blood_group,
              b.name AS branch_name, b.address AS branch_address, b.phone AS branch_phone,
              d.full_name AS ordered_by_doctor_name,
              u_app.full_name AS approved_by_name
       FROM diagnostic_orders o
       JOIN diagnostic_tests t ON t.id = o.test_id
       JOIN patients p ON p.id = o.patient_id
       JOIN branches b ON b.id = o.branch_id
       LEFT JOIN doctors d ON d.id = o.ordered_by_doctor_id
       LEFT JOIN users u_app ON u_app.id = o.approved_by
       WHERE o.id = $1`,
      [id]
    );
    if (ordRes.rowCount === 0) throw httpError(404, 'Diagnostic order not found');

    const eventsRes = await query(
      `SELECT * FROM diagnostic_order_events WHERE order_id = $1 ORDER BY created_at ASC`,
      [id]
    );

    res.json({ order: ordRes.rows[0], events: eventsRes.rows });
  } catch (err) {
    next(err);
  }
});

const createOrderSchema = z.object({
  patient_id: z.string().uuid(),
  branch_id: z.string().uuid().optional(),
  test_id: z.string().uuid(),
  ordered_by_doctor_id: z.string().uuid().optional().nullable(),
  appointment_id: z.string().uuid().optional().nullable(),
  priority: z.enum(['routine', 'urgent', 'stat']).default('routine'),
});

router.post(
  '/orders',
  authenticate,
  authorize('admin', 'doctor'),
  validate(createOrderSchema),
  async (req, res, next) => {
    try {
      const d = req.body;
      const branchId = d.branch_id || req.user.branch_id;
      if (!branchId) throw httpError(400, 'branch_id is required');

      const created = await withTransaction(async (client) => {
        const ordRes = await client.query(
          `INSERT INTO diagnostic_orders (patient_id, branch_id, test_id, ordered_by_doctor_id, appointment_id, priority, status)
           VALUES ($1,$2,$3,$4,$5,$6,'ordered') RETURNING *`,
          [d.patient_id, branchId, d.test_id, d.ordered_by_doctor_id || null, d.appointment_id || null, d.priority]
        );
        const order = ordRes.rows[0];

        await client.query(
          `INSERT INTO diagnostic_order_events (order_id, from_status, to_status, actor_id, actor_name, note)
           VALUES ($1, NULL, 'ordered', $2, $3, $4)`,
          [order.id, req.user.id, req.user.full_name, `Order created with ${d.priority} priority`]
        );

        await logAudit(
          {
            req,
            branchId,
            entityType: 'diagnostic_order',
            entityId: order.order_code,
            action: 'CREATE_DIAGNOSTIC_ORDER',
            afterState: { status: 'ordered', priority: d.priority },
          },
          client
        );

        return order;
      });

      emitLiveEvent('diagnostic_update', { order_id: created.id, status: 'ordered' });
      res.status(201).json({ order: created });
    } catch (err) {
      next(err);
    }
  }
);

const transitionSchema = z.object({
  status: z.enum(['sample_collected', 'in_lab', 'under_review', 'approved', 'delivered', 'cancelled']),
  result_value: z.string().max(1000).optional().nullable(),
  result_summary: z.string().max(2000).optional().nullable(),
  is_abnormal: z.boolean().optional(),
  reviewer_notes: z.string().max(1000).optional().nullable(),
  note: z.string().max(400).optional().nullable(),
});

router.patch(
  '/orders/:id/transition',
  authenticate,
  authorize('admin', 'doctor'),
  validate(transitionSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const d = req.body;

      if (d.status === 'approved' && !['pathologist', 'doctor', 'admin'].includes(req.user.role)) {
        throw httpError(
          403,
          'Only an authorized Pathologist, Doctor, or Admin can digitally approve diagnostic reports.'
        );
      }

      const updated = await withTransaction(async (client) => {
        const curRes = await client.query(
          `SELECT o.*, t.name AS test_name, p.user_id AS patient_user_id, p.full_name AS patient_name
           FROM diagnostic_orders o
           JOIN diagnostic_tests t ON t.id = o.test_id
           JOIN patients p ON p.id = o.patient_id
           WHERE o.id = $1 FOR UPDATE`,
          [id]
        );
        if (curRes.rowCount === 0) throw httpError(404, 'Diagnostic order not found');
        const current = curRes.rows[0];

        const updRes = await client.query(
          `UPDATE diagnostic_orders SET
             status = $1::varchar,
             result_value = COALESCE($2, result_value),
             result_summary = COALESCE($3, result_summary),
             is_abnormal = COALESCE($4, is_abnormal),
             reviewer_notes = COALESCE($5, reviewer_notes),
             collected_by = CASE WHEN $1::varchar = 'sample_collected' THEN $6::uuid ELSE collected_by END,
             collected_at = CASE WHEN $1::varchar = 'sample_collected' THEN NOW() ELSE collected_at END,
             processed_by = CASE WHEN $1::varchar IN ('in_lab','under_review') THEN $6::uuid ELSE processed_by END,
             processed_at = CASE WHEN $1::varchar = 'under_review' THEN NOW() ELSE processed_at END,
             approved_by = CASE WHEN $1::varchar = 'approved' THEN $6::uuid ELSE approved_by END,
             approved_at = CASE WHEN $1::varchar = 'approved' THEN NOW() ELSE approved_at END,
             delivered_at = CASE WHEN $1::varchar = 'delivered' THEN NOW() ELSE delivered_at END,
             version = version + 1
           WHERE id = $7
           RETURNING *`,
          [
            d.status,
            d.result_value ?? null,
            d.result_summary ?? null,
            d.is_abnormal ?? null,
            d.reviewer_notes ?? null,
            req.user.id,
            id,
          ]
        );

        await client.query(
          `INSERT INTO diagnostic_order_events (order_id, from_status, to_status, actor_id, actor_name, note)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            id,
            current.status,
            d.status,
            req.user.id,
            req.user.full_name,
            d.note || d.reviewer_notes || `Status moved to ${d.status.replace('_', ' ')}`,
          ]
        );

        if (d.status === 'approved') {
          await client.query(
            `INSERT INTO notifications (recipient_user_id, patient_id, branch_id, category, title, message, channel, metadata)
             VALUES ($1,$2,$3,'report_ready',$4,$5,'sms_queued',$6)`,
            [
              current.patient_user_id || null,
              current.patient_id,
              current.branch_id,
              `Report Ready: ${current.test_name}`,
              `Dear ${current.patient_name}, your ${current.test_name} report (${current.order_code}) has been approved by ${req.user.full_name} and is now available online.`,
              JSON.stringify({ order_id: current.id, order_code: current.order_code }),
            ]
          );
        }

        await logAudit(
          {
            req,
            branchId: current.branch_id,
            entityType: 'diagnostic_order',
            entityId: current.order_code,
            action: d.status === 'approved' ? 'APPROVE_REPORT' : `SAMPLE_${d.status.toUpperCase()}`,
            reason: d.note || d.reviewer_notes || null,
            beforeState: { status: current.status },
            afterState: { status: d.status, is_abnormal: d.is_abnormal ?? current.is_abnormal },
          },
          client
        );

        return updRes.rows[0];
      });

      emitLiveEvent('diagnostic_update', { order_id: id, status: d.status });
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

