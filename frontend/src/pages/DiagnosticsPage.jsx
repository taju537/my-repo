import { useEffect, useState } from 'react';
import { TestTube2, Plus, Search, Printer, CheckCircle2, AlertTriangle, FlaskConical, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Field, Modal, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatDateTime } from '../lib/format';

const STAGES = ['', 'ordered', 'sample_collected', 'in_lab', 'under_review', 'approved', 'delivered'];

export default function DiagnosticsPage() {
  const { selectedBranchId } = useBranch();
  const { user } = useAuth();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [tests, setTests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ patient_id: '', test_id: '', ordered_by_doctor_id: '', priority: 'routine' });

  const [resultModal, setResultModal] = useState(null);
  const [resultForm, setResultForm] = useState({ result_value: '', result_summary: '', is_abnormal: false, reviewer_notes: '' });
  const [reportDetail, setReportDetail] = useState(null);

  const isStaff = user && user.role !== 'patient';
  const canCreate = user && ['admin', 'branch_manager', 'doctor', 'receptionist', 'lab_tech'].includes(user.role);
  const canApprove = user && ['admin', 'pathologist', 'doctor'].includes(user.role);

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await api('/diagnostics/orders', { params: { branch_id: selectedBranchId || undefined, status: statusFilter || undefined, search: search || undefined } });
      setOrders(res.orders || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadOrders(); }, [selectedBranchId, statusFilter, search]);

  useEffect(() => {
    api('/diagnostics/tests').then((r) => setTests(r.tests || [])).catch(() => {});
    if (isStaff) {
      api('/patients').then((r) => setPatients(r.patients || [])).catch(() => {});
      api('/doctors').then((r) => setDoctors(r.doctors || [])).catch(() => {});
    }
  }, [isStaff]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      const res = await api('/diagnostics/orders', { method: 'POST', body: { ...form, branch_id: selectedBranchId || undefined, ordered_by_doctor_id: form.ordered_by_doctor_id || null } });
      toast.success(`Diagnostic sample created: ${res.order.order_code}`);
      setCreateOpen(false);
      loadOrders();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function transition(id, status, extra = {}) {
    try {
      await api(`/diagnostics/orders/${id}/transition`, { method: 'PATCH', body: { status, ...extra } });
      toast.success(status === 'approved' ? 'Report digitally approved & patient notified!' : `Sample moved to ${status.replace('_', ' ')}`);
      setResultModal(null);
      loadOrders();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function openReport(id) {
    try {
      const res = await api(`/diagnostics/orders/${id}`);
      setReportDetail(res);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Laboratory & Imaging"
        title="Diagnostics"
        description="Track every sample from collection to lab processing, pathologist approval, and instant patient report delivery."
        actions={canCreate && <button onClick={() => { setForm({ patient_id: patients[0]?.id || '', test_id: tests[0]?.id || '', ordered_by_doctor_id: '', priority: 'routine' }); setCreateOpen(true); }} className="btn-primary"><Plus className="w-4 h-4" /> New Test Order</button>}
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {STAGES.map((st) => (
          <button key={st || 'all'} onClick={() => setStatusFilter(st)} className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${statusFilter === st ? 'bg-[#199A8E] text-white border-[#199A8E]' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'}`}>
            {st ? st.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'All Samples'}
          </button>
        ))}
      </div>

      <div className="surface-card p-3.5 mb-5 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Sample ID, Patient, or Test..." className="input-dark pl-9" />
        </div>
        <span className="text-xs text-slate-500 ml-auto">{orders.length} order(s)</span>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <Spinner label="Loading diagnostic pipeline..." />
        ) : orders.length === 0 ? (
          <EmptyState icon={TestTube2} title="No diagnostic orders found" description="Create a new test order or change the stage filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Sample ID</th>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5">Test & Department</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Result</th>
                  <th className="px-5 py-3.5 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 whitespace-nowrap"><div className="font-mono text-xs text-[#199A8E]">{o.order_code}</div><div className="text-[11px] text-slate-500">{o.branch_code}</div></td>
                    <td className="px-5 py-4"><div className="font-medium text-slate-900">{o.patient_name}</div><div className="text-xs text-slate-500">{o.patient_code}</div></td>
                    <td className="px-5 py-4"><div className="text-slate-700">{o.test_name}</div><div className="text-xs text-slate-500">{o.department} · {o.sample_type}</div></td>
                    <td className="px-5 py-4"><Badge tone={o.priority === 'stat' ? 'rose' : o.priority === 'urgent' ? 'amber' : 'neutral'}>{o.priority.toUpperCase()}</Badge></td>
                    <td className="px-5 py-4"><Badge status={o.status} /></td>
                    <td className="px-5 py-4 text-xs max-w-[180px] truncate">
                      {o.result_value ? <span className={o.is_abnormal ? 'text-rose-700 font-medium' : 'text-slate-700'}>{o.is_abnormal && <AlertTriangle className="w-3 h-3 inline mr-1" />}{o.result_value}</span> : <span className="text-slate-400">Pending</span>}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {isStaff && o.status === 'ordered' && <button onClick={() => transition(o.id, 'sample_collected')} className="text-xs text-sky-600 hover:text-sky-700">Collect Sample</button>}
                        {isStaff && o.status === 'sample_collected' && <button onClick={() => transition(o.id, 'in_lab')} className="text-xs text-sky-600 hover:text-sky-700">Start Lab</button>}
                        {isStaff && o.status === 'in_lab' && (
                          <button onClick={() => { setResultModal({ order: o, targetStatus: 'under_review' }); setResultForm({ result_value: o.result_value || '', result_summary: o.result_summary || '', is_abnormal: o.is_abnormal || false, reviewer_notes: '' }); }} className="text-xs text-amber-600 hover:text-amber-700 inline-flex items-center gap-1">
                            <FlaskConical className="w-3.5 h-3.5" /> Enter Result
                          </button>
                        )}
                        {o.status === 'under_review' && canApprove && (
                          <button onClick={() => { setResultModal({ order: o, targetStatus: 'approved' }); setResultForm({ result_value: o.result_value || '', result_summary: o.result_summary || '', is_abnormal: o.is_abnormal || false, reviewer_notes: '' }); }} className="text-xs text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {isStaff && o.status === 'approved' && <button onClick={() => transition(o.id, 'delivered')} className="text-xs text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1"><Send className="w-3 h-3" /> Deliver</button>}
                        <button onClick={() => openReport(o.id)} className="text-xs text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Report</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Diagnostic Order">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Patient" required>
            <select className="input-dark" required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
              <option value="">Select patient...</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_code})</option>)}
            </select>
          </Field>
          <Field label="Diagnostic Test" required>
            <select className="input-dark" required value={form.test_id} onChange={(e) => setForm({ ...form, test_id: e.target.value })}>
              <option value="">Select test...</option>
              {tests.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.department}) — ৳{t.price}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Referring Doctor">
              <select className="input-dark" value={form.ordered_by_doctor_id} onChange={(e) => setForm({ ...form, ordered_by_doctor_id: e.target.value })}>
                <option value="">Walk-in / Self</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
            </Field>
            <Field label="Priority">
              <select className="input-dark" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT (Critical)</option>
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Order</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(resultModal)} onClose={() => setResultModal(null)} title={resultModal?.targetStatus === 'approved' ? `Review & Approve — ${resultModal?.order?.order_code}` : `Enter Lab Results — ${resultModal?.order?.order_code}`} subtitle={resultModal ? `${resultModal.order.test_name} · Normal Range: ${resultModal.order.normal_range || 'See guideline'}` : ''}>
        {resultModal && (
          <form onSubmit={(e) => { e.preventDefault(); transition(resultModal.order.id, resultModal.targetStatus, resultForm); }} className="space-y-4">
            <Field label="Result Value / Measurement" required><input className="input-dark" required value={resultForm.result_value} onChange={(e) => setResultForm({ ...resultForm, result_value: e.target.value })} placeholder="e.g. HbA1c: 7.4%" /></Field>
            <Field label="Clinical Interpretation / Summary" required><textarea className="input-dark min-h-[85px]" required value={resultForm.result_summary} onChange={(e) => setResultForm({ ...resultForm, result_summary: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-xs text-rose-700"><input type="checkbox" checked={resultForm.is_abnormal} onChange={(e) => setResultForm({ ...resultForm, is_abnormal: e.target.checked })} className="accent-rose-500" />Flag result as abnormal / outside reference range</label>
            {resultModal.targetStatus === 'approved' && <Field label="Pathologist Approval Note"><input className="input-dark" placeholder="Verified and signed digitally" value={resultForm.reviewer_notes} onChange={(e) => setResultForm({ ...resultForm, reviewer_notes: e.target.value })} /></Field>}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setResultModal(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className={resultModal.targetStatus === 'approved' ? 'btn-emerald' : 'btn-primary'}>{resultModal.targetStatus === 'approved' ? 'Approve & Notify Patient' : 'Submit for Review'}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(reportDetail)} onClose={() => setReportDetail(null)} size="xl" title={reportDetail ? `Diagnostic Report — ${reportDetail.order.order_code}` : 'Report'}>
        {reportDetail && (
          <div className="space-y-6">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 print:bg-white print:text-black print:border-neutral-300">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div><h2 className="text-lg font-bold text-slate-900 print:text-black">MedCore Diagnostics</h2><p className="text-xs text-slate-500">{reportDetail.order.branch_name} · {reportDetail.order.branch_address}</p></div>
                <div className="text-right text-xs"><div className="font-mono text-[#199A8E]">{reportDetail.order.order_code}</div><div className="text-slate-500 mt-0.5">{formatDateTime(reportDetail.order.created_at)}</div></div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-slate-200 text-xs">
                <div><span className="text-slate-500">Patient</span><div className="font-medium text-slate-900 mt-0.5">{reportDetail.order.patient_name}</div></div>
                <div><span className="text-slate-500">Patient ID</span><div className="font-mono text-slate-700 mt-0.5">{reportDetail.order.patient_code}</div></div>
                <div><span className="text-slate-500">Test</span><div className="font-medium text-slate-900 mt-0.5">{reportDetail.order.test_name}</div></div>
                <div><span className="text-slate-500">Status</span><div className="mt-0.5"><Badge status={reportDetail.order.status} /></div></div>
              </div>
              <div className="py-5 space-y-3">
                <div><div className="text-[11px] uppercase tracking-wider text-slate-500">Measured Result</div><div className={`text-xl font-semibold mt-1 ${reportDetail.order.is_abnormal ? 'text-rose-600' : 'text-[#199A8E]'}`}>{reportDetail.order.result_value || 'Pending laboratory processing'}</div></div>
                <div className="text-xs text-slate-500">Reference Range: <span className="text-slate-700">{reportDetail.order.normal_range || '—'}</span></div>
                <div><div className="text-[11px] uppercase tracking-wider text-slate-500">Interpretation</div><p className="text-sm text-slate-700 mt-1 leading-relaxed">{reportDetail.order.result_summary || 'Results not finalized yet.'}</p></div>
                {reportDetail.order.approved_by_name && <div className="pt-3 border-t border-slate-200 text-xs text-[#116961]">Digitally approved by <strong>{reportDetail.order.approved_by_name}</strong> on {formatDateTime(reportDetail.order.approved_at)}</div>}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Sample Lifecycle History</div>
              <div className="space-y-2">
                {reportDetail.events.map((ev) => (
                  <div key={ev.id} className="text-xs flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <span><span className="text-slate-700 font-medium">{ev.to_status.replace('_', ' ')}</span><span className="text-slate-500 ml-2">— {ev.note}</span></span>
                    <span className="text-slate-500 whitespace-nowrap">{ev.actor_name} · {formatDateTime(ev.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print"><button onClick={() => window.print()} className="btn-primary"><Printer className="w-4 h-4" /> Print / Save PDF</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

