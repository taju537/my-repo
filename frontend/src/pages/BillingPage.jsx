import { useEffect, useState } from 'react';
import { Wallet, Plus, Download, CreditCard, RotateCcw, Trash2, Eye, Printer } from 'lucide-react';
import { api, apiUrl, getToken } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Field, Modal, PageHeader, Spinner, StatCard } from '../components/ui/Primitives';
import { formatCurrency, formatDateTime } from '../lib/format';

export default function BillingPage() {
  const { selectedBranchId } = useBranch();
  const { user } = useAuth();
  const toast = useToast();

  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({ total_billed: 0, total_collected: 0, total_outstanding: 0, total_refunded: 0, total_discounts: 0 });
  const [patients, setPatients] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [invForm, setInvForm] = useState({
    patient_id: '', discount_type: 'flat', discount_value: 0, tax_percent: 0, initial_payment: 0, payment_method: 'cash',
    items: [{ item_type: 'consultation', description: 'Specialist Consultation', quantity: 1, unit_price: 1000 }],
  });

  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'cash', reference_no: '' });

  const [refundModal, setRefundModal] = useState(null);
  const [refundForm, setRefundForm] = useState({ amount: '', refund_method: 'cash', reason: '' });
  const [detail, setDetail] = useState(null);

  const canCreate = user && ['admin', 'branch_manager', 'accountant', 'receptionist'].includes(user.role);
  const canRefund = user && ['admin', 'branch_manager', 'accountant'].includes(user.role);

  async function loadInvoices() {
    setLoading(true);
    try {
      const res = await api('/billing/invoices', { params: { branch_id: selectedBranchId || undefined, status: statusFilter || undefined } });
      setInvoices(res.invoices || []);
      setSummary(res.summary || summary);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadInvoices(); }, [selectedBranchId, statusFilter]);
  useEffect(() => { if (canCreate) api('/patients').then((r) => setPatients(r.patients || [])).catch(() => { }); }, [canCreate]);

  const previewSubtotal = invForm.items.reduce((s, it) => s + Number(it.quantity || 1) * Number(it.unit_price || 0), 0);
  const previewDiscount = invForm.discount_type === 'percent' ? Math.min(previewSubtotal, previewSubtotal * (Number(invForm.discount_value || 0) / 100)) : Math.min(previewSubtotal, Number(invForm.discount_value || 0));
  const previewTotal = Math.max(0, previewSubtotal - previewDiscount);

  async function handleCreateInvoice(e) {
    e.preventDefault();
    try {
      const res = await api('/billing/invoices', {
        method: 'POST',
        body: {
          ...invForm, branch_id: selectedBranchId || undefined,
          discount_value: Number(invForm.discount_value || 0), tax_percent: Number(invForm.tax_percent || 0),
          initial_payment: Number(invForm.initial_payment || 0),
          items: invForm.items.map((it) => ({ ...it, quantity: Number(it.quantity || 1), unit_price: Number(it.unit_price || 0) })),
        },
      });
      toast.success(`Invoice ${res.invoice.invoice_code} created`);
      setCreateOpen(false);
      loadInvoices();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handlePayment(e) {
    e.preventDefault();
    try {
      await api(`/billing/invoices/${payModal.id}/payments`, { method: 'POST', body: { ...payForm, amount: Number(payForm.amount) } });
      toast.success('Payment recorded successfully');
      setPayModal(null);
      loadInvoices();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleRefund(e) {
    e.preventDefault();
    try {
      await api(`/billing/invoices/${refundModal.id}/refunds`, { method: 'POST', body: { ...refundForm, amount: Number(refundForm.amount) } });
      toast.success('Refund issued & logged to audit trail');
      setRefundModal(null);
      loadInvoices();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function openDetail(id) {
    try { const res = await api(`/billing/invoices/${id}`); setDetail(res); } catch (err) { toast.error(err.message); }
  }

  async function exportCsv() {
    try {
      const res = await fetch(apiUrl(`/billing/export/csv${selectedBranchId ? `?branch_id=${selectedBranchId}` : ''}`), { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'medcore-financial-ledger.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Financial ledger exported as CSV');
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Payments, Partial Balances & Refunds"
        title="Billing & Finance"
        description="Server-calculated invoicing with discounts, multi-method partial payments, audited refunds, and instant CSV ledger export."
        actions={
          <div className="flex gap-2">
            {canRefund && <button onClick={exportCsv} className="btn-secondary"><Download className="w-4 h-4" /> Export CSV</button>}
            {canCreate && <button onClick={() => { setInvForm((f) => ({ ...f, patient_id: patients[0]?.id || '' })); setCreateOpen(true); }} className="btn-primary"><Plus className="w-4 h-4" /> New Invoice</button>}
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Billed" value={formatCurrency(summary.total_billed)} icon={Wallet} />
        <StatCard label="Collected" value={formatCurrency(summary.total_collected)} icon={CreditCard} accent="emerald" />
        <StatCard label="Outstanding Due" value={formatCurrency(summary.total_outstanding)} accent="amber" />
        <StatCard label="Refunds Issued" value={formatCurrency(summary.total_refunded)} icon={RotateCcw} accent="rose" />
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {['', 'unpaid', 'partial', 'paid', 'refunded'].map((st) => (
          <button key={st || 'all'} onClick={() => setStatusFilter(st)} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${statusFilter === st ? 'bg-white text-black border-white' : 'bg-[#0b0b0b] border-[#222222] text-neutral-400 hover:text-white'}`}>
            {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Invoices'}
          </button>
        ))}
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <Spinner label="Loading financial ledger..." />
        ) : invoices.length === 0 ? (
          <EmptyState icon={Wallet} title="No invoices found" description="Create a consultation or diagnostic invoice to start tracking payments." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#080808] text-[11px] uppercase tracking-wider text-neutral-500 border-b border-[#1d1d1d]">
                <tr>
                  <th className="px-5 py-3.5">Invoice</th>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5 text-right">Paid</th>
                  <th className="px-5 py-3.5 text-right">Balance Due</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#181818]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#111111]">
                    <td className="px-5 py-4 whitespace-nowrap"><div className="font-mono text-xs text-emerald-400">{inv.invoice_code}</div><div className="text-[11px] text-neutral-500">{inv.branch_code} · {formatDateTime(inv.created_at)}</div></td>
                    <td className="px-5 py-4"><div className="font-medium text-white">{inv.patient_name}</div><div className="text-xs text-neutral-500">{inv.patient_code}</div></td>
                    <td className="px-5 py-4 text-right font-mono text-xs text-white">{formatCurrency(inv.total_amount)}</td>
                    <td className="px-5 py-4 text-right font-mono text-xs text-emerald-400">{formatCurrency(inv.paid_amount)}</td>
                    <td className="px-5 py-4 text-right font-mono text-xs"><span className={Number(inv.balance_due) > 0 ? 'text-amber-400 font-semibold' : 'text-neutral-500'}>{formatCurrency(inv.balance_due)}</span></td>
                    <td className="px-5 py-4"><Badge status={inv.status} /></td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        {canCreate && Number(inv.balance_due) > 0 && <button onClick={() => { setPayModal(inv); setPayForm({ amount: String(inv.balance_due), payment_method: 'cash', reference_no: '' }); }} className="text-xs text-emerald-400 hover:text-emerald-300">Pay</button>}
                        {canRefund && Number(inv.paid_amount) - Number(inv.refunded_amount) > 0 && <button onClick={() => { setRefundModal(inv); setRefundForm({ amount: '', refund_method: 'cash', reason: '' }); }} className="text-xs text-rose-400 hover:text-rose-300">Refund</button>}
                        <button onClick={() => openDetail(inv.id)} className="text-xs text-neutral-300 hover:text-white inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> Receipt</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Unified Invoice" size="xl">
        <form onSubmit={handleCreateInvoice} className="space-y-5">
          <Field label="Patient" required>
            <select className="input-dark" required value={invForm.patient_id} onChange={(e) => setInvForm({ ...invForm, patient_id: e.target.value })}>
              <option value="">Select patient...</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_code})</option>)}
            </select>
          </Field>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-300">Line Items</span>
              <button type="button" onClick={() => setInvForm({ ...invForm, items: [...invForm.items, { item_type: 'diagnostic', description: '', quantity: 1, unit_price: 500 }] })} className="text-xs text-emerald-400 hover:text-emerald-300">+ Add Item</button>
            </div>
            {invForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select className="input-dark col-span-3 text-xs" value={item.item_type} onChange={(e) => { const c = [...invForm.items]; c[idx].item_type = e.target.value; setInvForm({ ...invForm, items: c }); }}>
                  <option value="consultation">Consultation</option><option value="diagnostic">Diagnostic</option><option value="procedure">Procedure</option><option value="other">Other</option>
                </select>
                <input className="input-dark col-span-5 text-xs" required placeholder="Description" value={item.description} onChange={(e) => { const c = [...invForm.items]; c[idx].description = e.target.value; setInvForm({ ...invForm, items: c }); }} />
                <input type="number" min="1" className="input-dark col-span-1 text-xs" value={item.quantity} onChange={(e) => { const c = [...invForm.items]; c[idx].quantity = e.target.value; setInvForm({ ...invForm, items: c }); }} />
                <input type="number" min="0" className="input-dark col-span-2 text-xs" value={item.unit_price} onChange={(e) => { const c = [...invForm.items]; c[idx].unit_price = e.target.value; setInvForm({ ...invForm, items: c }); }} />
                <button type="button" disabled={invForm.items.length === 1} onClick={() => setInvForm({ ...invForm, items: invForm.items.filter((_, i) => i !== idx) })} className="col-span-1 flex justify-center text-neutral-500 hover:text-rose-400 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Discount Type"><select className="input-dark" value={invForm.discount_type} onChange={(e) => setInvForm({ ...invForm, discount_type: e.target.value })}><option value="flat">Flat (৳)</option><option value="percent">Percent (%)</option></select></Field>
            <Field label="Discount Value"><input type="number" min="0" className="input-dark" value={invForm.discount_value} onChange={(e) => setInvForm({ ...invForm, discount_value: e.target.value })} /></Field>
            <Field label="Initial Payment"><input type="number" min="0" className="input-dark" value={invForm.initial_payment} onChange={(e) => setInvForm({ ...invForm, initial_payment: e.target.value })} /></Field>
            <Field label="Method"><select className="input-dark" value={invForm.payment_method} onChange={(e) => setInvForm({ ...invForm, payment_method: e.target.value })}><option value="cash">Cash</option><option value="card">Card</option><option value="mobile_banking">Mobile Banking</option><option value="bank_transfer">Bank Transfer</option><option value="insurance">Insurance</option></select></Field>
          </div>
          <div className="p-4 rounded-xl bg-[#080808] border border-[#1f1f1f] flex flex-wrap items-center justify-between gap-4 text-sm">
            <div><span className="text-neutral-400">Subtotal: </span><span className="text-white font-mono">{formatCurrency(previewSubtotal)}</span><span className="text-neutral-500 mx-2">·</span><span className="text-neutral-400">Discount: </span><span className="text-emerald-400 font-mono">-{formatCurrency(previewDiscount)}</span></div>
            <div className="text-lg font-semibold font-mono text-white">Total: {formatCurrency(previewTotal)}</div>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary">Create Invoice</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(payModal)} onClose={() => setPayModal(null)} title={`Record Payment — ${payModal?.invoice_code || ''}`} size="sm">
        {payModal && (
          <form onSubmit={handlePayment} className="space-y-4">
            <div className="p-3 rounded-lg bg-[#080808] border border-[#1f1f1f] text-xs flex justify-between"><span className="text-neutral-400">Remaining Balance Due</span><span className="text-amber-400 font-mono font-semibold">{formatCurrency(payModal.balance_due)}</span></div>
            <Field label="Payment Amount (Partial or Full)" required><input type="number" step="0.01" min="1" max={payModal.balance_due} className="input-dark" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></Field>
            <Field label="Payment Method"><select className="input-dark" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}><option value="cash">Cash</option><option value="card">Card</option><option value="mobile_banking">Mobile Banking</option><option value="bank_transfer">Bank Transfer</option></select></Field>
            <Field label="Reference No."><input className="input-dark" placeholder="Optional TXN ID" value={payForm.reference_no} onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setPayModal(null)} className="btn-secondary">Cancel</button><button type="submit" className="btn-emerald">Confirm Payment</button></div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(refundModal)} onClose={() => setRefundModal(null)} title={`Issue Refund — ${refundModal?.invoice_code || ''}`} size="sm">
        {refundModal && (
          <form onSubmit={handleRefund} className="space-y-4">
            <Field label="Refund Amount" required><input type="number" step="0.01" min="1" max={Number(refundModal.paid_amount) - Number(refundModal.refunded_amount)} className="input-dark" required value={refundForm.amount} onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })} /></Field>
            <Field label="Refund Method"><select className="input-dark" value={refundForm.refund_method} onChange={(e) => setRefundForm({ ...refundForm, refund_method: e.target.value })}><option value="cash">Cash</option><option value="card">Card</option><option value="mobile_banking">Mobile Banking</option><option value="bank_transfer">Bank Transfer</option></select></Field>
            <Field label="Mandatory Audit Reason" required><textarea className="input-dark min-h-[70px]" required placeholder="Explain why this refund is being issued..." value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setRefundModal(null)} className="btn-secondary">Cancel</button><button type="submit" className="btn-danger bg-rose-500 text-black border-rose-500 hover:bg-rose-400">Issue Refund</button></div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail ? `Receipt — ${detail.invoice.invoice_code}` : 'Receipt'}>
        {detail && (
          <div className="space-y-5 text-xs">
            <div className="flex justify-between pb-3 border-b border-[#1f1f1f]">
              <div><div className="text-base font-semibold text-white">MedCore Healthcare</div><div className="text-neutral-400">{detail.invoice.branch_name}</div></div>
              <div className="text-right"><div className="font-mono text-emerald-400">{detail.invoice.invoice_code}</div><div className="text-neutral-500">{formatDateTime(detail.invoice.created_at)}</div></div>
            </div>
            <div className="divide-y divide-[#1a1a1a]">
              {detail.items.map((it) => <div key={it.id} className="py-2.5 flex justify-between"><span>{it.description} × {it.quantity}</span><span className="font-mono text-white">{formatCurrency(it.line_total)}</span></div>)}
            </div>
            <div className="p-3.5 rounded-lg bg-[#080808] border border-[#1f1f1f] space-y-1.5">
              <div className="flex justify-between"><span className="text-neutral-400">Subtotal</span><span className="font-mono">{formatCurrency(detail.invoice.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Discount</span><span className="font-mono text-emerald-400">-{formatCurrency(detail.invoice.discount_amount)}</span></div>
              <div className="flex justify-between text-sm font-semibold text-white pt-1.5 border-t border-[#1e1e1e]"><span>Total</span><span className="font-mono">{formatCurrency(detail.invoice.total_amount)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Paid</span><span className="font-mono text-emerald-400">{formatCurrency(detail.invoice.paid_amount)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Refunded</span><span className="font-mono text-rose-400">{formatCurrency(detail.invoice.refunded_amount)}</span></div>
              <div className="flex justify-between font-semibold text-amber-400"><span>Balance Due</span><span className="font-mono">{formatCurrency(detail.invoice.balance_due)}</span></div>
            </div>
            <div className="flex justify-end no-print"><button onClick={() => window.print()} className="btn-primary"><Printer className="w-4 h-4" /> Print Receipt</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

