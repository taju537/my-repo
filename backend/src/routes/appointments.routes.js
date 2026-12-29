const express = require('express');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');
const { emitLiveEvent } = require('../services/queueEvents');

const router = express.Router();

const createApptSchema = z.object({
  patient_id: z.string().uuid().optional(),
  doctor_id: z.string().uuid(),
  branch_id: z.string().uuid().optional(),
  slot_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot_time: z.string().regex(/^\d{2}:\d{2}$/),
  visit_type: z.enum(['consultation', 'follow_up', 'report_review']).default('consultation'),
  reason: z.string().max(400).optional().nullable(),
  auto_check_in: z.boolean().optional(),
  // Optional integrated checkout fields (used by Appointment Payment screen)
  create_invoice: z.boolean().optional(),
  admin_fee: z.number().nonnegative().max(5000).optional(),
  discount_amount: z.number().nonnegative().optional(),
  pay_now: z.boolean().optional(),
  payment_method: z.enum(['cash', 'card', 'mobile_banking', 'bank_transfer', 'insurance']).optional(),
});

const rescheduleSchema = z.object({
  slot_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot_time: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().max(300).optional(),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { branch_id, doctor_id, date, status } = req.query;
    const conditions = [];
    const params = [];

    if (req.user.role === 'patient') {
      params.push(req.user.id);
      conditions.push(`p.user_id = $${params.length}`);
    }
    if (branch_id) {
      params.push(branch_id);
      conditions.push(`a.branch_id = $${params.length}`);
    }
    if (doctor_id) {
      params.push(doctor_id);
      conditions.push(`a.doctor_id = $${params.length}`);
    }
    if (date) {
      params.push(date);
      conditions.push(`a.slot_date = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT a.*,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.gender AS patient_gender,
              d.full_name AS doctor_name, d.specialty, d.room_number, d.consultation_fee, d.availability_status,
              b.name AS branch_name, b.code AS branch_code,
              q.status AS queue_status
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN branches b ON b.id = a.branch_id
       LEFT JOIN queue_entries q ON q.appointment_id = a.id
       ${where}
       ORDER BY a.slot_date DESC, a.slot_time ASC, a.serial_number ASC
       LIMIT 150`,
      params
    );

    res.json({ appointments: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, validate(createApptSchema), async (req, res, next) => {
  try {
    const d = req.body;

    const created = await withTransaction(async (client) => {
      let patientId = d.patient_id;
      if (req.user.role === 'patient') {
        const ownPat = await client.query('SELECT id FROM patients WHERE user_id = $1', [req.user.id]);
        if (ownPat.rowCount === 0) throw httpError(400, 'Patient profile not linked');
        patientId = ownPat.rows[0].id;
      }
      if (!patientId) {
        throw httpError(400, 'Please select a patient before booking.');
      }

      const docRes = await client.query('SELECT * FROM doctors WHERE id = $1', [d.doctor_id]);
      if (docRes.rowCount === 0) throw httpError(404, 'Doctor not found');
      const doctor = docRes.rows[0];
      const branchId = d.branch_id || doctor.branch_id;

      const blockRes = await client.query(
        `SELECT * FROM doctor_schedule_blocks
         WHERE doctor_id = $1 AND block_date = $2 AND status = 'active'
           AND (start_time IS NULL OR ($3::time >= start_time AND $3::time < end_time))
         LIMIT 1`,
        [d.doctor_id, d.slot_date, d.slot_time]
      );
      if (blockRes.rowCount > 0) {
        throw httpError(409, `Doctor is unavailable during this slot: ${blockRes.rows[0].reason}`, {
          code: 'SLOT_BLOCKED',
        });
      }

      const serialRes = await client.query(
        `SELECT COALESCE(MAX(serial_number), 0)::int + 1 AS next_serial
         FROM appointments
         WHERE doctor_id = $1 AND slot_date = $2 AND status NOT IN ('cancelled','rescheduled')`,
        [d.doctor_id, d.slot_date]
      );
      const serialNumber = serialRes.rows[0].next_serial;

      const apptStatus = d.auto_check_in ? 'checked_in' : 'confirmed';
      const apptRes = await client.query(
        `INSERT INTO appointments (
          patient_id, doctor_id, branch_id, slot_date, slot_time, serial_number,
          visit_type, status, reason, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        RETURNING *`,
        [
          patientId, d.doctor_id, branchId, d.slot_date, d.slot_time, serialNumber,
          d.visit_type, apptStatus, d.reason || null, req.user.id,
        ]
      );
      const appt = apptRes.rows[0];

      if (d.auto_check_in) {
        await client.query(
          `INSERT INTO queue_entries (appointment_id, branch_id, doctor_id, patient_id, queue_date, serial_number, status)
           VALUES ($1,$2,$3,$4,$5,$6,'waiting')`,
          [appt.id, branchId, d.doctor_id, patientId, d.slot_date, serialNumber]
        );
      }

      let invoice = null;
      if (d.create_invoice) {
        const consultFee = Number(doctor.consultation_fee || 0);
        const adminFee = Number(d.admin_fee ?? 50);
        const subtotal = +(consultFee + adminFee).toFixed(2);
        const discount = Math.min(subtotal, Number(d.discount_amount || 0));
        const total = +(subtotal - discount).toFixed(2);
        const paid = d.pay_now ? total : 0;
        const balance = +(total - paid).toFixed(2);
        const invStatus = balance === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

        const invRes = await client.query(
          `INSERT INTO invoices (
            patient_id, branch_id, appointment_id, subtotal, discount_type, discount_value,
            discount_amount, tax_amount, total_amount, paid_amount, refunded_amount,
            balance_due, status, notes, created_by
          ) VALUES ($1,$2,$3,$4,'flat',$5,$5,0,$6,$7,0,$8,$9,$10,$11)
          RETURNING *`,
          [
            patientId,
            branchId,
            appt.id,
            subtotal,
            discount,
            total,
            paid,
            balance,
            invStatus,
            `Appointment booking ${appt.appointment_code}`,
            req.user.id,
          ]
        );
        invoice = invRes.rows[0];

        await client.query(
          `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, line_total)
           VALUES
             ($1, 'consultation', $2, 1, $3, $3),
             ($1, 'other', 'Platform & Admin Fee', 1, $4, $4)`,
          [invoice.id, `Consultation — ${doctor.full_name} (${doctor.specialty})`, consultFee, adminFee]
        );

        if (paid > 0) {
          await client.query(
            `INSERT INTO payments (invoice_id, branch_id, amount, payment_method, reference_no, received_by)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [
              invoice.id,
              branchId,
              paid,
              d.payment_method || 'card',
              `TXN-${Date.now().toString().slice(-6)}`,
              req.user.id,
            ]
          );
        }
      }

      await logAudit(
        {
          req,
          branchId,
          entityType: 'appointment',
          entityId: appt.appointment_code,
          action: d.create_invoice ? 'BOOK_AND_PAY' : 'BOOK_APPOINTMENT',
          reason: d.reason || 'Appointment scheduled',
          afterState: {
            slot_date: d.slot_date,
            slot_time: d.slot_time,
            serial_number: serialNumber,
            status: apptStatus,
            invoice_code: invoice?.invoice_code || null,
          },
        },
        client
      );

      return { appointment: appt, invoice };
    });

    emitLiveEvent('appointment_created', {
      appointment_id: created.appointment.id,
      doctor_id: created.appointment.doctor_id,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/check-in',
  authenticate,
  authorize('admin', 'branch_manager', 'receptionist', 'doctor'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const entry = await withTransaction(async (client) => {
        const apptRes = await client.query('SELECT * FROM appointments WHERE id = $1 FOR UPDATE', [id]);
        if (apptRes.rowCount === 0) throw httpError(404, 'Appointment not found');
        const appt = apptRes.rows[0];

        if (['cancelled', 'completed', 'rescheduled'].includes(appt.status)) {
          throw httpError(400, `Cannot check in an appointment with status "${appt.status}"`);
        }

        await client.query(
          `UPDATE appointments SET status = 'checked_in', version = version + 1 WHERE id = $1`,
          [id]
        );

        const qRes = await client.query(
          `INSERT INTO queue_entries (appointment_id, branch_id, doctor_id, patient_id, queue_date, serial_number, status)
           VALUES ($1,$2,$3,$4,$5,$6,'waiting')
           ON CONFLICT (appointment_id) DO UPDATE SET status = 'waiting', updated_at = NOW()
           RETURNING *`,
          [appt.id, appt.branch_id, appt.doctor_id, appt.patient_id, appt.slot_date, appt.serial_number]
        );

        await logAudit(
          {
            req,
            branchId: appt.branch_id,
            entityType: 'appointment',
            entityId: appt.appointment_code,
            action: 'CHECK_IN',
            afterState: { serial_number: appt.serial_number, status: 'checked_in' },
          },
          client
        );

        return qRes.rows[0];
      });

      emitLiveEvent('queue_update', { doctor_id: entry.doctor_id, branch_id: entry.branch_id });
      res.json({ queue_entry: entry });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/reschedule', authenticate, validate(rescheduleSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { slot_date, slot_time, reason } = req.body;

    const newAppt = await withTransaction(async (client) => {
      const oldRes = await client.query('SELECT * FROM appointments WHERE id = $1 FOR UPDATE', [id]);
      if (oldRes.rowCount === 0) throw httpError(404, 'Appointment not found');
      const oldAppt = oldRes.rows[0];

      await client.query(
        `UPDATE appointments SET status = 'rescheduled', version = version + 1 WHERE id = $1`,
        [id]
      );
      await client.query(`DELETE FROM queue_entries WHERE appointment_id = $1`, [id]);

      const serialRes = await client.query(
        `SELECT COALESCE(MAX(serial_number), 0)::int + 1 AS next_serial
         FROM appointments
         WHERE doctor_id = $1 AND slot_date = $2 AND status NOT IN ('cancelled','rescheduled')`,
        [oldAppt.doctor_id, slot_date]
      );
      const nextSerial = serialRes.rows[0].next_serial;

      const createdRes = await client.query(
        `INSERT INTO appointments (
          patient_id, doctor_id, branch_id, slot_date, slot_time, serial_number,
          visit_type, status, reason, rescheduled_from_id, created_by
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,'confirmed',$8,$9,$10)
        RETURNING *`,
        [
          oldAppt.patient_id, oldAppt.doctor_id, oldAppt.branch_id, slot_date, slot_time,
          nextSerial, oldAppt.visit_type, reason || oldAppt.reason, oldAppt.id, req.user.id,
        ]
      );

      await logAudit(
        {
          req,
          branchId: oldAppt.branch_id,
          entityType: 'appointment',
          entityId: createdRes.rows[0].appointment_code,
          action: 'RESCHEDULE_APPOINTMENT',
          reason: reason || 'Rescheduled from previous slot',
          beforeState: { code: oldAppt.appointment_code, slot_date: oldAppt.slot_date, slot_time: oldAppt.slot_time },
          afterState: { slot_date, slot_time, serial_number: nextSerial },
        },
        client
      );

      return createdRes.rows[0];
    });

    emitLiveEvent('queue_update', { doctor_id: newAppt.doctor_id, branch_id: newAppt.branch_id });
    res.json({ appointment: newAppt });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const reason = req.body?.reason || 'Cancelled by request';
    const updated = await withTransaction(async (client) => {
      const oldRes = await client.query('SELECT * FROM appointments WHERE id = $1 FOR UPDATE', [id]);
      if (oldRes.rowCount === 0) throw httpError(404, 'Appointment not found');
      const old = oldRes.rows[0];

      const resUpd = await client.query(
        `UPDATE appointments SET status = 'cancelled', version = version + 1 WHERE id = $1 RETURNING *`,
        [id]
      );
      await client.query('DELETE FROM queue_entries WHERE appointment_id = $1', [id]);

      await logAudit(
        {
          req,
          branchId: old.branch_id,
          entityType: 'appointment',
          entityId: old.appointment_code,
          action: 'CANCEL_APPOINTMENT',
          reason,
          beforeState: { status: old.status },
          afterState: { status: 'cancelled' },
        },
        client
      );
      return resUpd.rows[0];
    });

    emitLiveEvent('queue_update', { doctor_id: updated.doctor_id, branch_id: updated.branch_id });
    res.json({ appointment: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

