const express = require('express');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/',
  authenticate,
  authorize('admin'),
  async (req, res, next) => {
    try {
      const { entity_type, action, search, branch_id } = req.query;
      const conditions = [];
      const params = [];

      if (branch_id) {
        params.push(branch_id);
        conditions.push(`a.branch_id = $${params.length}`);
      }
      if (entity_type) {
        params.push(entity_type);
        conditions.push(`a.entity_type = $${params.length}`);
      }
      if (action) {
        params.push(`%${action}%`);
        conditions.push(`LOWER(a.action) LIKE LOWER($${params.length})`);
      }
      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(LOWER(a.actor_name) LIKE LOWER($${params.length}) OR LOWER(a.entity_id) LIKE LOWER($${params.length}) OR LOWER(COALESCE(a.reason,'')) LIKE LOWER($${params.length}))`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await query(
        `SELECT a.*, b.name AS branch_name, b.code AS branch_code
         FROM audit_logs a
         LEFT JOIN branches b ON b.id = a.branch_id
         ${where}
         ORDER BY a.created_at DESC
         LIMIT 200`,
        params
      );

      res.json({ logs: result.rows });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

