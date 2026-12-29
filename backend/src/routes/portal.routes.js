const express = require('express');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const patRes = await query(
      `SELECT p.*, b.name AS registered_branch_name
       FROM patients p
       LEFT JOIN branches b ON b.id = p.registered_branch_id
       WHERE p.user_id = $1`,
      [req.user.id]
    );

    if (patRes.rowCount === 0) {
      return res.json({ patient: null, appointments: [], diagnostics: [], invoices: [], notifications: [] });
    }

    const patient = patRes.rows[0];
    const [appointments, diagnostics, invoices, notifications] = await Promise.all([
      query(
        `SELECT a.*, d.full_name AS doctor_name, d.specialty, d.room_number, d.avg_consult_minutes,
                d.availability_status, b.name AS branch_name, q.status AS queue_status,
                (SELECT COUNT(*)::int FROM queue_entries qe
                 WHERE qe.doctor_id = a.doctor_id AND qe.queue_date = a.slot_date
                   AND qe.status IN ('waiting','called') AND qe.serial_number < a.serial_number) AS patients_ahead,
                (SELECT qe.serial_number FROM queue_entries qe
                 WHERE qe.doctor_id = a.doctor_id AND qe.queue_date = a.slot_date
                   AND qe.status = 'in_consultation' ORDER BY qe.serial_number DESC LIMIT 1) AS current_serial
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         JOIN branches b ON b.id = a.branch_id
         LEFT JOIN queue_entries q ON q.appointment_id = a.id
         WHERE a.patient_id = $1
         ORDER BY a.slot_date DESC, a.slot_time DESC`,
        [patient.id]
      ),
      query(
        `SELECT o.*, t.name AS test_name, t.code AS test_code, t.department, t.normal_range, t.unit,
                b.name AS branch_name, u.full_name AS approved_by_name
         FROM diagnostic_orders o
         JOIN diagnostic_tests t ON t.id = o.test_id
         JOIN branches b ON b.id = o.branch_id
         LEFT JOIN users u ON u.id = o.approved_by
         WHERE o.patient_id = $1
         ORDER BY o.created_at DESC`,
        [patient.id]
      ),
      query(
        `SELECT i.*, b.name AS branch_name
         FROM invoices i
         JOIN branches b ON b.id = i.branch_id
         WHERE i.patient_id = $1
         ORDER BY i.created_at DESC`,
        [patient.id]
      ),
      query(
        `SELECT * FROM notifications WHERE patient_id = $1 OR recipient_user_id = $2 ORDER BY created_at DESC LIMIT 20`,
        [patient.id, req.user.id]
      ),
    ]);

    res.json({
      patient,
      appointments: appointments.rows,
      diagnostics: diagnostics.rows,
      invoices: invoices.rows,
      notifications: notifications.rows,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

