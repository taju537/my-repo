const express = require('express');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    let result;
    if (req.user.role === 'patient') {
      result = await query(
        `SELECT n.*
         FROM notifications n
         LEFT JOIN patients p ON p.id = n.patient_id
         WHERE n.recipient_user_id = $1 OR p.user_id = $1
         ORDER BY n.created_at DESC LIMIT 40`,
        [req.user.id]
      );
    } else if (req.user.role === 'admin' || req.user.role === 'branch_manager') {
      result = await query(
        `SELECT n.*, b.code AS branch_code
         FROM notifications n
         LEFT JOIN branches b ON b.id = n.branch_id
         ORDER BY n.created_at DESC LIMIT 50`
      );
    } else {
      result = await query(
        `SELECT n.*, b.code AS branch_code
         FROM notifications n
         LEFT JOIN branches b ON b.id = n.branch_id
         WHERE n.recipient_user_id = $1 OR n.branch_id = $2
         ORDER BY n.created_at DESC LIMIT 40`,
        [req.user.id, req.user.branch_id]
      );
    }

    const unreadCount = result.rows.filter((n) => !n.is_read).length;
    res.json({ notifications: result.rows, unread_count: unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/mark-all-read', authenticate, async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      await query('UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE');
    } else {
      await query('UPDATE notifications SET is_read = TRUE WHERE recipient_user_id = $1', [req.user.id]);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

