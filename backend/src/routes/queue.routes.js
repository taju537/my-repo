const express = require('express');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');
const { queueEvents, emitLiveEvent } = require('../services/queueEvents');

const router = express.Router();

router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

  const onEvent = (evt) => {
    res.write(`data: ${JSON.stringify(evt)}\n\n`);
  };

  queueEvents.on('live', onEvent);

  const heartbeat = setInterval(() => {
    res.write(`: ping\n\n`);
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    queueEvents.off('live', onEvent);
  });
});

router.get('/track/:appointmentCode', async (req, res, next) => {
  try {
    const code = req.params.appointmentCode.trim().toUpperCase();
    const resAppt = await query(
      `SELECT a.id, a.appointment_code, a.slot_date, a.slot_time, a.serial_number, a.status AS appointment_status,
              p.full_name AS patient_name,
              d.id AS doctor_id, d.full_name AS doctor_name, d.specialty, d.room_number, d.avg_consult_minutes,
              d.availability_status, d.unavailable_reason,
              b.name AS branch_name,
              q.status AS queue_status
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN branches b ON b.id = a.branch_id
       LEFT JOIN queue_entries q ON q.appointment_id = a.id
       WHERE UPPER(a.appointment_code) = $1`,
      [code]
    );

    if (resAppt.rowCount === 0) {
      throw httpError(404, `No appointment found with code "${code}"`);
    }

    const row = resAppt.rows[0];
    const statsRes = await query(
      `SELECT
         (SELECT serial_number FROM queue_entries
          WHERE doctor_id = $1 AND queue_date = $2 AND status = 'in_consultation'
          ORDER BY serial_number DESC LIMIT 1) AS current_serial,
         (SELECT COUNT(*)::int FROM queue_entries
          WHERE doctor_id = $1 AND queue_date = $2 AND status IN ('waiting','called') AND serial_number < $3) AS patients_ahead`,
      [row.doctor_id, row.slot_date, row.serial_number]
    );

    const stats = statsRes.rows[0];
    const patientsAhead = row.queue_status === 'in_consultation' || row.queue_status === 'completed' ? 0 : stats.patients_ahead;

    res.json({
      tracking: {
        ...row,
        patient_display_name: row.patient_name
          .split(' ')
          .map((part, i) => (i === 0 ? part : part[0] + '***'))
          .join(' '),
        current_serial: stats.current_serial || 0,
        patients_ahead: patientsAhead,
        estimated_wait_minutes: patientsAhead * row.avg_consult_minutes,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/board', async (req, res, next) => {
  try {
    const { branch_id, doctor_id } = req.query;
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    const conditions = [`q.queue_date = $1`];
    const params = [date];

    if (branch_id) {
      params.push(branch_id);
      conditions.push(`q.branch_id = $${params.length}`);
    }
    if (doctor_id) {
      params.push(doctor_id);
      conditions.push(`q.doctor_id = $${params.length}`);
    }

    const entriesRes = await query(
      `SELECT q.*,
              a.appointment_code, TO_CHAR(a.slot_time, 'HH24:MI') AS slot_time, a.visit_type, a.reason,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone,
              d.full_name AS doctor_name, d.specialty, d.room_number, d.avg_consult_minutes,
              d.availability_status, b.name AS branch_name, b.code AS branch_code
       FROM queue_entries q
       JOIN appointments a ON a.id = q.appointment_id
       JOIN patients p ON p.id = q.patient_id
       JOIN doctors d ON d.id = q.doctor_id
       JOIN branches b ON b.id = q.branch_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.full_name ASC, q.serial_number ASC`,
      params
    );

    const byDoctor = {};
    for (const entry of entriesRes.rows) {
      if (!byDoctor[entry.doctor_id]) {
        byDoctor[entry.doctor_id] = {
          doctor_id: entry.doctor_id,
          doctor_name: entry.doctor_name,
          specialty: entry.specialty,
          room_number: entry.room_number,
          branch_name: entry.branch_name,
          branch_code: entry.branch_code,
          avg_consult_minutes: entry.avg_consult_minutes,
          availability_status: entry.availability_status,
          current_serial: null,
          waiting_count: 0,
          completed_count: 0,
          on_hold_count: 0,
          entries: [],
        };
      }
      const group = byDoctor[entry.doctor_id];
      if (entry.status === 'in_consultation') group.current_serial = entry.serial_number;
      if (entry.status === 'waiting' || entry.status === 'called') group.waiting_count++;
      if (entry.status === 'completed') group.completed_count++;
      if (entry.status === 'on_hold') group.on_hold_count++;
      group.entries.push(entry);
    }

    const groups = Object.values(byDoctor).map((g) => {
      let waitingAhead = g.current_serial ? 1 : 0;
      g.entries = g.entries.map((e) => {
        let estWait = 0;
        if (e.status === 'waiting' || e.status === 'called') {
          estWait = waitingAhead * g.avg_consult_minutes;
          waitingAhead++;
        }
        return { ...e, estimated_wait_minutes: estWait };
      });
      return g;
    });

    res.json({ date, queues: groups, total_entries: entriesRes.rowCount });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/call-next/:doctorId',
  authenticate,
  authorize('admin', 'doctor'),
  async (req, res, next) => {
    try {
      const { doctorId } = req.params;
      const date = req.body?.date || new Date().toISOString().slice(0, 10);

      const result = await withTransaction(async (client) => {
        const activeRes = await client.query(
          `UPDATE queue_entries SET status = 'completed', completed_at = NOW()
           WHERE doctor_id = $1 AND queue_date = $2 AND status = 'in_consultation'
           RETURNING appointment_id`,
          [doctorId, date]
        );
        if (activeRes.rowCount > 0) {
          await client.query(
            `UPDATE appointments SET status = 'completed', version = version + 1 WHERE id = $1`,
            [activeRes.rows[0].appointment_id]
          );
        }

        const nextRes = await client.query(
          `SELECT * FROM queue_entries
           WHERE doctor_id = $1 AND queue_date = $2 AND status IN ('waiting','called')
           ORDER BY serial_number ASC LIMIT 1 FOR UPDATE`,
          [doctorId, date]
        );

        if (nextRes.rowCount === 0) {
          await client.query(
            `UPDATE doctors SET availability_status = 'available' WHERE id = $1 AND availability_status = 'in_consultation'`,
            [doctorId]
          );
          return { completed_previous: activeRes.rowCount > 0, next: null };
        }

        const nextEntry = nextRes.rows[0];
        const updRes = await client.query(
          `UPDATE queue_entries SET status = 'in_consultation', called_at = COALESCE(called_at, NOW()), started_at = NOW()
           WHERE id = $1 RETURNING *`,
          [nextEntry.id]
        );
        await client.query(
          `UPDATE appointments SET status = 'in_consultation', version = version + 1 WHERE id = $1`,
          [nextEntry.appointment_id]
        );
        await client.query(
          `UPDATE doctors SET availability_status = 'in_consultation' WHERE id = $1`,
          [doctorId]
        );

        await logAudit(
          {
            req,
            branchId: nextEntry.branch_id,
            entityType: 'queue_entry',
            entityId: nextEntry.id,
            action: 'CALL_NEXT_SERIAL',
            afterState: { serial_number: nextEntry.serial_number, status: 'in_consultation' },
          },
          client
        );

        return { completed_previous: activeRes.rowCount > 0, next: updRes.rows[0] };
      });

      emitLiveEvent('queue_update', { doctor_id: doctorId, action: 'call_next' });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

const updateQueueStatusSchema = z.object({
  status: z.enum(['waiting', 'called', 'in_consultation', 'on_hold', 'skipped', 'completed', 'no_show']),
  hold_note: z.string().max(200).optional().nullable(),
});

router.patch(
  '/:id/status',
  authenticate,
  authorize('admin', 'doctor'),
  validate(updateQueueStatusSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status, hold_note } = req.body;

      const updated = await withTransaction(async (client) => {
        const curRes = await client.query('SELECT * FROM queue_entries WHERE id = $1 FOR UPDATE', [id]);
        if (curRes.rowCount === 0) throw httpError(404, 'Queue entry not found');
        const current = curRes.rows[0];

        const updRes = await client.query(
          `UPDATE queue_entries
           SET status = $1::varchar,
               hold_note = COALESCE($2, hold_note),
               called_at = CASE WHEN $1::varchar = 'called' THEN NOW() ELSE called_at END,
               started_at = CASE WHEN $1::varchar = 'in_consultation' THEN NOW() ELSE started_at END,
               completed_at = CASE WHEN $1::varchar IN ('completed','no_show') THEN NOW() ELSE completed_at END
           WHERE id = $3 RETURNING *`,
          [status, hold_note || null, id]
        );

        const apptStatusMap = {
          waiting: 'checked_in',
          called: 'checked_in',
          in_consultation: 'in_consultation',
          on_hold: 'checked_in',
          skipped: 'checked_in',
          completed: 'completed',
          no_show: 'no_show',
        };
        await client.query(
          `UPDATE appointments SET status = $1, version = version + 1 WHERE id = $2`,
          [apptStatusMap[status], current.appointment_id]
        );

        await logAudit(
          {
            req,
            branchId: current.branch_id,
            entityType: 'queue_entry',
            entityId: id,
            action: 'QUEUE_STATUS_CHANGE',
            reason: hold_note || `Serial #${current.serial_number} changed to ${status}`,
            beforeState: { status: current.status },
            afterState: { status },
          },
          client
        );

        return updRes.rows[0];
      });

      emitLiveEvent('queue_update', { doctor_id: updated.doctor_id, branch_id: updated.branch_id });
      res.json({ queue_entry: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

