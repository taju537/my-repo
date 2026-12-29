const express = require('express');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/pulse', async (req, res, next) => {
  try {
    const result = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM branches WHERE is_active = TRUE) AS branches,
        (SELECT COUNT(*)::int FROM patients) AS total_patients,
        (SELECT COUNT(*)::int FROM appointments WHERE slot_date = CURRENT_DATE AND status NOT IN ('cancelled','rescheduled')) AS today_appointments,
        (SELECT COUNT(*)::int FROM queue_entries WHERE queue_date = CURRENT_DATE AND status IN ('waiting','called','in_consultation')) AS active_queue,
        (SELECT COUNT(*)::int FROM diagnostic_orders WHERE status IN ('ordered','sample_collected','in_lab','under_review')) AS pending_diagnostics,
        (SELECT COUNT(*)::int FROM diagnostic_orders WHERE status = 'approved') AS reports_ready,
        (SELECT COALESCE(SUM(paid_amount - refunded_amount), 0)::numeric FROM invoices) AS net_revenue,
        (SELECT COALESCE(SUM(balance_due), 0)::numeric FROM invoices WHERE status NOT IN ('cancelled','refunded')) AS outstanding_balance,
        (SELECT COUNT(*)::int FROM doctors WHERE availability_status = 'available') AS doctors_available,
        (SELECT COUNT(*)::int FROM doctors) AS total_doctors
    `);
    res.json({ pulse: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/dashboard',
  authenticate,
  authorize('admin'),
  async (req, res, next) => {
    try {
      const { branch_id } = req.query;
      const bParams = branch_id ? [branch_id] : [];
      const bCond = (alias) => (branch_id ? `AND ${alias}.branch_id = $1` : '');
      const bWhere = (alias) => (branch_id ? `WHERE ${alias}.branch_id = $1` : '');

      const [kpis, branchPerf, revenueTrend, apptBreakdown, diagPipeline, doctorUtil, recentAlerts] =
        await Promise.all([
          query(
            `SELECT
               (SELECT COUNT(*)::int FROM patients) AS total_patients,
               (SELECT COUNT(*)::int FROM appointments a WHERE a.slot_date = CURRENT_DATE AND a.status NOT IN ('cancelled','rescheduled') ${bCond('a')}) AS today_appointments,
               (SELECT COUNT(*)::int FROM appointments a WHERE a.status = 'reschedule_required' ${bCond('a')}) AS reschedule_required,
               (SELECT COUNT(*)::int FROM queue_entries q WHERE q.queue_date = CURRENT_DATE AND q.status IN ('waiting','called') ${bCond('q')}) AS waiting_now,
               (SELECT COUNT(*)::int FROM diagnostic_orders o WHERE o.status = 'under_review' ${bCond('o')}) AS awaiting_approval,
               (SELECT COALESCE(SUM(i.total_amount), 0)::numeric FROM invoices i WHERE i.status <> 'cancelled' ${bCond('i')}) AS total_billed,
               (SELECT COALESCE(SUM(i.paid_amount - i.refunded_amount), 0)::numeric FROM invoices i ${bWhere('i')}) AS net_collected,
               (SELECT COALESCE(SUM(i.balance_due), 0)::numeric FROM invoices i WHERE i.status NOT IN ('cancelled','refunded') ${bCond('i')}) AS balance_due,
               (SELECT COALESCE(SUM(i.refunded_amount), 0)::numeric FROM invoices i ${bWhere('i')}) AS total_refunds`,
            bParams
          ),
          query(`
            SELECT
              b.id, b.code, b.name, b.city,
              (SELECT COUNT(*)::int FROM doctors d WHERE d.branch_id = b.id) AS doctors,
              (SELECT COUNT(*)::int FROM appointments a WHERE a.branch_id = b.id AND a.status NOT IN ('cancelled','rescheduled')) AS appointments,
              (SELECT COUNT(*)::int FROM diagnostic_orders o WHERE o.branch_id = b.id) AS diagnostic_orders,
              (SELECT COALESCE(SUM(i.paid_amount - i.refunded_amount), 0)::numeric FROM invoices i WHERE i.branch_id = b.id) AS net_revenue,
              (SELECT COALESCE(SUM(i.balance_due), 0)::numeric FROM invoices i WHERE i.branch_id = b.id AND i.status NOT IN ('cancelled','refunded')) AS outstanding
            FROM branches b
            WHERE b.is_active = TRUE
            ORDER BY net_revenue DESC
          `),
          query(
            `SELECT
               TO_CHAR(DATE(i.created_at), 'Mon DD') AS day_label,
               DATE(i.created_at) AS day,
               COALESCE(SUM(i.total_amount), 0)::numeric AS billed,
               COALESCE(SUM(i.paid_amount - i.refunded_amount), 0)::numeric AS collected
             FROM invoices i
             WHERE i.created_at >= NOW() - INTERVAL '7 days' ${bCond('i')}
             GROUP BY DATE(i.created_at)
             ORDER BY day ASC`,
            bParams
          ),
          query(
            `SELECT status, COUNT(*)::int AS count
             FROM appointments a
             ${bWhere('a')}
             GROUP BY status
             ORDER BY count DESC`,
            bParams
          ),
          query(
            `SELECT status, COUNT(*)::int AS count
             FROM diagnostic_orders o
             ${bWhere('o')}
             GROUP BY status`,
            bParams
          ),
          query(
            `SELECT d.id, d.full_name, d.specialty, d.availability_status, b.code AS branch_code,
                    (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id AND a.status NOT IN ('cancelled','rescheduled')) AS total_appts,
                    (SELECT COUNT(*)::int FROM queue_entries q WHERE q.doctor_id = d.id AND q.queue_date = CURRENT_DATE AND q.status IN ('waiting','called','in_consultation')) AS active_queue
             FROM doctors d
             JOIN branches b ON b.id = d.branch_id
             ${bWhere('d')}
             ORDER BY total_appts DESC`,
            bParams
          ),
          query(
            `SELECT id, category, title, message, created_at
             FROM notifications n
             ${bWhere('n')}
             ORDER BY created_at DESC LIMIT 6`,
            bParams
          ),
        ]);

      res.json({
        kpis: kpis.rows[0],
        branch_performance: branchPerf.rows,
        revenue_trend: revenueTrend.rows,
        appointment_breakdown: apptBreakdown.rows,
        diagnostic_pipeline: diagPipeline.rows,
        doctor_utilization: doctorUtil.rows,
        recent_alerts: recentAlerts.rows,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

