const { query } = require('../config/db');

async function logAudit(
  {
    req,
    actor,
    branchId = null,
    entityType,
    entityId,
    action,
    reason = null,
    beforeState = null,
    afterState = null,
  },
  client = null
) {
  const user = actor || (req && req.user) || {
    id: null,
    full_name: 'System',
    role: 'system',
    branch_id: null,
  };

  const ip =
    (req &&
      (req.headers['x-forwarded-for'] ||
        req.socket?.remoteAddress ||
        req.ip)) ||
    null;

  const runner = client || { query };
  await runner.query(
    `INSERT INTO audit_logs (
       actor_id, actor_name, actor_role, branch_id,
       entity_type, entity_id, action, reason,
       before_state, after_state, ip_address
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      user.id || null,
      user.full_name || 'Unknown',
      user.role || 'unknown',
      branchId || user.branch_id || null,
      entityType,
      String(entityId),
      action,
      reason,
      beforeState ? JSON.stringify(beforeState) : null,
      afterState ? JSON.stringify(afterState) : null,
      ip ? String(ip).slice(0, 60) : null,
    ]
  );
}

module.exports = { logAudit };

