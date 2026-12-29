const express = require('express');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');
const { emitLiveEvent } = require('../services/queueEvents');

const router = express.Router();

function buildSlots(shiftStart, shiftEnd, intervalMinutes) {
  const [sh, sm] = String(shiftStart).slice(0, 5).split(':').map(Number);
  const [eh, em] = String(shiftEnd).slice(0, 5).split(':').map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  const slots = [];
  for (let m = start; m < end; m += intervalMinutes) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

router.get('/', async (req, res, next) => {
  try {
    const { branch_id, specialty, status } = req.query;
    const conditions = [];
    const params = [];

    if (branch_id) {
      params.push(branch_id);
      conditions.push(`d.branch_id = $${params.length}`);
    }
    if (specialty) {
      params.push(`%${specialty}%`);
      conditions.push(`LOWER(d.specialty) LIKE LOWER($${params.length})`);
    }
    if (status) {
      params.push(status);
      conditions.push(`d.availability_status = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT d.*,
              b.name AS branch_name,
              b.code AS branch_code,
              (SELECT COUNT(*)::int FROM queue_entries q
               WHERE q.doctor_id = d.id AND q.queue_date = CURRENT_DATE AND q.status IN ('waiting','called')) AS waiting_count,
              (SELECT q.serial_number FROM queue_entries q
               WHERE q.doctor_id = d.id AND q.queue_date = CURRENT_DATE AND q.status = 'in_consultation'
               ORDER BY q.serial_number DESC LIMIT 1) AS current_serial,
              (SELECT COUNT(*)::int FROM appointments a
               WHERE a.doctor_id = d.id AND a.slot_date = CURRENT_DATE AND a.status = 'reschedule_required') AS reschedule_count
       FROM doctors d
       JOIN branches b ON b.id = d.branch_id
       ${where}
       ORDER BY b.name ASC, d.full_name ASC`,
      params
    );

    res.json({ doctors: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT d.*,
              b.name AS branch_name,
              b.code AS branch_code,
              b.address AS branch_address,
              b.city AS branch_city,
              b.phone AS branch_phone,
              (SELECT COUNT(*)::int FROM queue_entries q
               WHERE q.doctor_id = d.id AND q.queue_date = CURRENT_DATE AND q.status IN ('waiting','called')) AS waiting_count,
              (SELECT q.serial_number FROM queue_entries q
               WHERE q.doctor_id = d.id AND q.queue_date = CURRENT_DATE AND q.status = 'in_consultation'
               ORDER BY q.serial_number DESC LIMIT 1) AS current_serial
       FROM doctors d
       JOIN branches b ON b.id = d.branch_id
       WHERE d.id = $1`,
      [id]
    );
    if (result.rowCount === 0) throw httpError(404, 'Doctor not found');
    res.json({ doctor: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/slots', async (req, res, next) => {
  try {
    const { id } = req.params;
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    const docRes = await query('SELECT * FROM doctors WHERE id = $1', [id]);
    if (docRes.rowCount === 0) throw httpError(404, 'Doctor not found');
    const doctor = docRes.rows[0];

    const blocksRes = await query(
      `SELECT * FROM doctor_schedule_blocks
       WHERE doctor_id = $1 AND block_date = $2 AND status = 'active'`,
      [id, date]
    );

    const bookedRes = await query(
      `SELECT TO_CHAR(slot_time, 'HH24:MI') AS slot_time, status
       FROM appointments
       WHERE doctor_id = $1 AND slot_date = $2 AND status NOT IN ('cancelled', 'rescheduled')`,
      [id, date]
    );
    const bookedSet = new Set(bookedRes.rows.map((r) => r.slot_time));

    const allSlots = buildSlots(doctor.shift_start, doctor.shift_end, doctor.avg_consult_minutes);
    const slots = allSlots.map((time) => {
      const blocked = blocksRes.rows.some((b) => {
        if (!b.start_time || !b.end_time) return true;
        const start = String(b.start_time).slice(0, 5);
        const end = String(b.end_time).slice(0, 5);
        return time >= start && time < end;
      });
      return {
        time,
        available: !blocked && !bookedSet.has(time),
        booked: bookedSet.has(time),
        blocked,
      };
    });

    res.json({
      doctor: {
        id: doctor.id,
        full_name: doctor.full_name,
        specialty: doctor.specialty,
        consultation_fee: doctor.consultation_fee,
        availability_status: doctor.availability_status,
        unavailable_reason: doctor.unavailable_reason,
      },
      date,
      blocks: blocksRes.rows,
      slots,
    });
  } catch (err) {
    next(err);
  }
});

const statusSchema = z.object({
  availability_status: z.enum(['available', 'in_consultation', 'on_leave', 'emergency_unavailable']),
  unavailable_reason: z.string().max(300).optional().nullable(),
});

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin', 'doctor'),
  validate(statusSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const beforeRes = await query('SELECT * FROM doctors WHERE id = $1', [id]);
      if (beforeRes.rowCount === 0) throw httpError(404, 'Doctor not found');
      const before = beforeRes.rows[0];

      const updated = await query(
        `UPDATE doctors
         SET availability_status = $1,
             unavailable_reason = $2,
             version = version + 1
         WHERE id = $3
         RETURNING *`,
        [req.body.availability_status, req.body.unavailable_reason || null, id]
      );

      await logAudit({
        req,
        branchId: before.branch_id,
        entityType: 'doctor',
        entityId: id,
        action: 'UPDATE_AVAILABILITY',
        reason: req.body.unavailable_reason || 'Availability status updated',
        beforeState: { availability_status: before.availability_status },
        afterState: { availability_status: updated.rows[0].availability_status },
      });

      emitLiveEvent('doctor_status', { doctor_id: id, status: req.body.availability_status });
      res.json({ doctor: updated.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

const emergencyBlockSchema = z.object({
  block_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
  end_time: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
  reason: z.string().min(4).max(300),
});

router.post(
  '/:id/emergency-block',
  authenticate,
  authorize('admin', 'doctor'),
  validate(emergencyBlockSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { block_date, start_time, end_time, reason } = req.body;

      const outcome = await withTransaction(async (client) => {
        const docRes = await client.query('SELECT * FROM doctors WHERE id = $1', [id]);
        if (docRes.rowCount === 0) throw httpError(404, 'Doctor not found');
        const doctor = docRes.rows[0];

        const blockRes = await client.query(
          `INSERT INTO doctor_schedule_blocks (doctor_id, branch_id, block_date, start_time, end_time, reason, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [id, doctor.branch_id, block_date, start_time || null, end_time || null, reason, req.user.id]
        );

        await client.query(
          `UPDATE doctors SET availability_status = 'emergency_unavailable', unavailable_reason = $1, version = version + 1 WHERE id = $2`,
          [reason, id]
        );

        const params = [id, block_date];
        let timeFilter = '';
        if (start_time && end_time) {
          params.push(start_time, end_time);
          timeFilter = `AND a.slot_time >= $3::time AND a.slot_time < $4::time`;
        }

        const affectedRes = await client.query(
          `UPDATE appointments a
           SET status = 'reschedule_required', version = a.version + 1
           FROM patients p
           WHERE a.patient_id = p.id
             AND a.doctor_id = $1
             AND a.slot_date = $2
             AND a.status IN ('confirmed', 'checked_in')
             ${timeFilter}
           RETURNING a.id, a.appointment_code, a.slot_time, p.id AS patient_id, p.user_id AS patient_user_id, p.full_name AS patient_name, p.phone`,
          params
        );

        for (const appt of affectedRes.rows) {
          await client.query(
            `INSERT INTO notifications (recipient_user_id, patient_id, branch_id, category, title, message, channel, metadata)
             VALUES ($1,$2,$3,'schedule_change',$4,$5,'sms_queued',$6)`,
            [
              appt.patient_user_id || null,
              appt.patient_id,
              doctor.branch_id,
              `Schedule Change — ${doctor.full_name}`,
              `Dear ${appt.patient_name}, your appointment (${appt.appointment_code}) at ${String(appt.slot_time).slice(0, 5)} on ${block_date} requires rescheduling. Reason: ${reason}. Our team will prioritize your new slot.`,
              JSON.stringify({ appointment_id: appt.id, appointment_code: appt.appointment_code, phone: appt.phone }),
            ]
          );
        }

        if (affectedRes.rowCount > 0) {
          const ids = affectedRes.rows.map((r) => r.id);
          await client.query(
            `DELETE FROM queue_entries WHERE appointment_id = ANY($1::uuid[]) AND status IN ('waiting','called','on_hold')`,
            [ids]
          );
        }

        await logAudit(
          {
            req,
            branchId: doctor.branch_id,
            entityType: 'doctor_schedule',
            entityId: doctor.doctor_code,
            action: 'EMERGENCY_BLOCK',
            reason,
            afterState: {
              block_date,
              start_time: start_time || 'full_day',
              end_time: end_time || 'full_day',
              affected_appointments: affectedRes.rowCount,
              notified_patients: affectedRes.rows.map((r) => r.appointment_code),
            },
          },
          client
        );

        return {
          block: blockRes.rows[0],
          affected_count: affectedRes.rowCount,
          affected_appointments: affectedRes.rows,
        };
      });

      emitLiveEvent('schedule_change', { doctor_id: id, affected_count: outcome.affected_count });
      res.status(201).json(outcome);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

