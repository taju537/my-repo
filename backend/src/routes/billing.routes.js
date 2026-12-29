const express = require('express');
const { z } = require('zod');
const { query, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { logAudit } = require('../middleware/audit');
const { httpError } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/invoices', authenticate, async (req, res, next) => {
  try {
    const { branch_id, status, search } = req.query;
    const conditions = [];
    const params = [];

    if (req.user.role === 'patient') {
      params.push(req.user.id);
      conditions.push(`p.user_id = $${params.length}`);
    }
    if (branch_id) {
      params.push(branch_id);
      conditions.push(`i.branch_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`i.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(LOWER(i.invoice_code) LIKE LOWER($${params.length}) OR LOWER(p.full_name) LIKE LOWER($${params.length}) OR p.phone LIKE $${params.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT i.*,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone,
              b.name AS branch_name, b.code AS branch_code,
              u.full_name AS created_by_name,
              (SELECT COUNT(*)::int FROM invoice_items ii WHERE ii.invoice_id = i.id) AS item_count
       FROM invoices i
       JOIN patients p ON p.id = i.patient_id
       JOIN branches b ON b.id = i.branch_id
       LEFT JOIN users u ON u.id = i.created_by
       ${where}
       ORDER BY i.created_at DESC
       LIMIT 150`,
      params
    );

    const summary = result.rows.reduce(
      (acc, r) => {
        acc.total_billed += Number(r.total_amount);
        acc.total_collected += Number(r.paid_amount);
        acc.total_refunded += Number(r.refunded_amount);
        acc.total_outstanding += Number(r.balance_due);
        acc.total_discounts += Number(r.discount_amount);
        return acc;
      },
      { total_billed: 0, total_collected: 0, total_refunded: 0, total_outstanding: 0, total_discounts: 0 }
    );

    res.json({ invoices: result.rows, summary });
  } catch (err) {
    next(err);
  }
});

router.get('/invoices/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const invRes = await query(
      `SELECT i.*,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.address AS patient_address,
              b.name AS branch_name, b.address AS branch_address, b.phone AS branch_phone
       FROM invoices i
       JOIN patients p ON p.id = i.patient_id
       JOIN branches b ON b.id = i.branch_id
       WHERE i.id = $1`,
      [id]
    );
    if (invRes.rowCount === 0) throw httpError(404, 'Invoice not found');

    const [items, payments, refunds] = await Promise.all([
      query('SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id ASC', [id]),
      query(
        `SELECT pay.*, u.full_name AS received_by_name
         FROM payments pay LEFT JOIN users u ON u.id = pay.received_by
         WHERE pay.invoice_id = $1 ORDER BY pay.paid_at DESC`,
        [id]
      ),
      query(
        `SELECT rf.*, u.full_name AS processed_by_name
         FROM refunds rf LEFT JOIN users u ON u.id = rf.processed_by
         WHERE rf.invoice_id = $1 ORDER BY rf.refunded_at DESC`,
        [id]
      ),
    ]);

    res.json({
      invoice: invRes.rows[0],
      items: items.rows,
      payments: payments.rows,
      refunds: refunds.rows,
    });
  } catch (err) {
    next(err);
  }
});

const createInvoiceSchema = z.object({
  patient_id: z.string().uuid(),
  branch_id: z.string().uuid().optional(),
  appointment_id: z.string().uuid().optional().nullable(),
  items: z
    .array(
      z.object({
        item_type: z.enum(['consultation', 'diagnostic', 'procedure', 'other']),
        description: z.string().min(2).max(200),
        quantity: z.number().int().positive().max(50).default(1),
        unit_price: z.number().nonnegative(),
      })
    )
    .min(1),
  discount_type: z.enum(['flat', 'percent']).default('flat'),
  discount_value: z.number().nonnegative().default(0),
  tax_percent: z.number().nonnegative().max(30).default(0),
  initial_payment: z.number().nonnegative().default(0),
  payment_method: z.enum(['cash', 'card', 'mobile_banking', 'bank_transfer', 'insurance']).default('cash'),
  notes: z.string().max(400).optional().nullable(),
});

router.post(
  '/invoices',
  authenticate,
  authorize('admin'),
  validate(createInvoiceSchema),
  async (req, res, next) => {
    try {
      const d = req.body;
      const branchId = d.branch_id || req.user.branch_id;
      if (!branchId) throw httpError(400, 'branch_id is required');

      const created = await withTransaction(async (client) => {
        const subtotal = d.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
        const discountAmount =
          d.discount_type === 'percent'
            ? Math.min(subtotal, +(subtotal * (d.discount_value / 100)).toFixed(2))
            : Math.min(subtotal, +d.discount_value.toFixed(2));
        const taxable = Math.max(0, subtotal - discountAmount);
        const taxAmount = +(taxable * (d.tax_percent / 100)).toFixed(2);
        const totalAmount = +(taxable + taxAmount).toFixed(2);
        const paidAmount = Math.min(totalAmount, +d.initial_payment.toFixed(2));
        const balanceDue = +(totalAmount - paidAmount).toFixed(2);
        const status = balanceDue === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

        const invRes = await client.query(
          `INSERT INTO invoices (
            patient_id, branch_id, appointment_id, subtotal, discount_type, discount_value,
            discount_amount, tax_amount, total_amount, paid_amount, refunded_amount,
            balance_due, status, notes, created_by
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,0,$11,$12,$13,$14)
          RETURNING *`,
          [
            d.patient_id, branchId, d.appointment_id || null, subtotal, d.discount_type,
            d.discount_value, discountAmount, taxAmount, totalAmount, paidAmount,
            balanceDue, status, d.notes || null, req.user.id,
          ]
        );
        const invoice = invRes.rows[0];

        for (const item of d.items) {
          await client.query(
            `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, line_total)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [invoice.id, item.item_type, item.description, item.quantity, item.unit_price, item.quantity * item.unit_price]
          );
        }

        if (paidAmount > 0) {
          await client.query(
            `INSERT INTO payments (invoice_id, branch_id, amount, payment_method, reference_no, received_by)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [invoice.id, branchId, paidAmount, d.payment_method, `TXN-${Date.now().toString().slice(-6)}`, req.user.id]
          );
        }

        await logAudit(
          {
            req,
            branchId,
            entityType: 'invoice',
            entityId: invoice.invoice_code,
            action: 'CREATE_INVOICE',
            afterState: { total_amount: totalAmount, paid_amount: paidAmount, balance_due: balanceDue, status },
          },
          client
        );

        return invoice;
      });

      res.status(201).json({ invoice: created });
    } catch (err) {
      next(err);
    }
  }
);

const paymentSchema = z.object({
  amount: z.number().positive(),
  payment_method: z.enum(['cash', 'card', 'mobile_banking', 'bank_transfer', 'insurance']),
  reference_no: z.string().max(80).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
});

router.post(
  '/invoices/:id/payments',
  authenticate,
  authorize('admin'),
  validate(paymentSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const d = req.body;

      const updated = await withTransaction(async (client) => {
        const invRes = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [id]);
        if (invRes.rowCount === 0) throw httpError(404, 'Invoice not found');
        const inv = invRes.rows[0];

        if (Number(d.amount) > Number(inv.balance_due)) {
          throw httpError(400, `Payment exceeds outstanding balance due (${inv.balance_due})`);
        }

        await client.query(
          `INSERT INTO payments (invoice_id, branch_id, amount, payment_method, reference_no, received_by, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [id, inv.branch_id, d.amount, d.payment_method, d.reference_no || `TXN-${Date.now().toString().slice(-6)}`, req.user.id, d.notes || null]
        );

        const newPaid = +(Number(inv.paid_amount) + Number(d.amount)).toFixed(2);
        const newBalance = Math.max(0, +(Number(inv.total_amount) - (newPaid - Number(inv.refunded_amount))).toFixed(2));
        const newStatus = newBalance === 0 ? 'paid' : 'partial';

        const updRes = await client.query(
          `UPDATE invoices SET paid_amount = $1, balance_due = $2, status = $3, version = version + 1 WHERE id = $4 RETURNING *`,
          [newPaid, newBalance, newStatus, id]
        );

        await logAudit(
          {
            req,
            branchId: inv.branch_id,
            entityType: 'invoice',
            entityId: inv.invoice_code,
            action: 'RECORD_PAYMENT',
            reason: `${d.payment_method} payment of ${d.amount}`,
            beforeState: { paid_amount: inv.paid_amount, balance_due: inv.balance_due },
            afterState: { paid_amount: newPaid, balance_due: newBalance, status: newStatus },
          },
          client
        );

        return updRes.rows[0];
      });

      res.json({ invoice: updated });
    } catch (err) {
      next(err);
    }
  }
);

const refundSchema = z.object({
  amount: z.number().positive(),
  refund_method: z.enum(['cash', 'card', 'mobile_banking', 'bank_transfer']).default('cash'),
  reason: z.string().min(4).max(300),
});

router.post(
  '/invoices/:id/refunds',
  authenticate,
  authorize('admin'),
  validate(refundSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const d = req.body;

      const updated = await withTransaction(async (client) => {
        const invRes = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [id]);
        if (invRes.rowCount === 0) throw httpError(404, 'Invoice not found');
        const inv = invRes.rows[0];

        const maxRefundable = +(Number(inv.paid_amount) - Number(inv.refunded_amount)).toFixed(2);
        if (Number(d.amount) > maxRefundable) {
          throw httpError(400, `Refund exceeds net collected amount (${maxRefundable})`);
        }

        await client.query(
          `INSERT INTO refunds (invoice_id, branch_id, amount, reason, refund_method, processed_by)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, inv.branch_id, d.amount, d.reason, d.refund_method, req.user.id]
        );

        const newRefunded = +(Number(inv.refunded_amount) + Number(d.amount)).toFixed(2);
        const netPaid = +(Number(inv.paid_amount) - newRefunded).toFixed(2);
        const newBalance = Math.max(0, +(Number(inv.total_amount) - netPaid).toFixed(2));
        const newStatus = netPaid === 0 ? 'refunded' : newBalance === 0 ? 'paid' : 'partial';

        const updRes = await client.query(
          `UPDATE invoices SET refunded_amount = $1, balance_due = $2, status = $3, version = version + 1 WHERE id = $4 RETURNING *`,
          [newRefunded, newBalance, newStatus, id]
        );

        await logAudit(
          {
            req,
            branchId: inv.branch_id,
            entityType: 'invoice',
            entityId: inv.invoice_code,
            action: 'ISSUE_REFUND',
            reason: d.reason,
            beforeState: { refunded_amount: inv.refunded_amount, status: inv.status },
            afterState: { refunded_amount: newRefunded, balance_due: newBalance, status: newStatus },
          },
          client
        );

        return updRes.rows[0];
      });

      res.json({ invoice: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/export/csv',
  authenticate,
  authorize('admin'),
  async (req, res, next) => {
    try {
      const { branch_id } = req.query;
      const params = [];
      const where = branch_id ? (params.push(branch_id), `WHERE i.branch_id = $1`) : '';
      const result = await query(
        `SELECT i.invoice_code, p.patient_code, p.full_name, b.name AS branch_name,
                i.subtotal, i.discount_amount, i.total_amount, i.paid_amount,
                i.refunded_amount, i.balance_due, i.status, i.created_at
         FROM invoices i
         JOIN patients p ON p.id = i.patient_id
         JOIN branches b ON b.id = i.branch_id
         ${where}
         ORDER BY i.created_at DESC`,
        params
      );

      const headers = ['Invoice Code', 'Patient ID', 'Patient Name', 'Branch', 'Subtotal', 'Discount', 'Total', 'Paid', 'Refunded', 'Balance Due', 'Status', 'Created At'];
      const csvRows = [
        headers.join(','),
        ...result.rows.map((r) =>
          [
            r.invoice_code,
            r.patient_code,
            `"${String(r.full_name).replace(/"/g, '""')}"`,
            `"${String(r.branch_name).replace(/"/g, '""')}"`,
            r.subtotal,
            r.discount_amount,
            r.total_amount,
            r.paid_amount,
            r.refunded_amount,
            r.balance_due,
            r.status,
            new Date(r.created_at).toISOString(),
          ].join(',')
        ),
      ];

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="medcore-financial-ledger.csv"');
      res.send(csvRows.join('\n'));
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

