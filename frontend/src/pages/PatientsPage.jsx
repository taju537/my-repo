import { useEffect, useState } from 'react';
import {
  Users,
  Search,
  UserPlus,
  Edit3,
  AlertTriangle,
  FileText,
  Calendar,
  Wallet,
  Building2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Field, Modal, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../lib/format';

export default function PatientsPage() {
  const { branches, selectedBranchId } = useBranch();
  const { user } = useAuth();
  const toast = useToast();

  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [form, setForm] = useState({
    full_name: '', phone: '', email: '', national_id: '', date_of_birth: '',
    gender: 'male', blood_group: 'O+', address: '', allergies: '', chronic_conditions: '',
    registered_branch_id: '',
  });

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [conflictMsg, setConflictMsg] = useState('');

  const canWrite = user && ['admin', 'branch_manager', 'receptionist', 'doctor'].includes(user.role);

  async function loadPatients(q = search) {
    setLoading(true);
    try {
      const res = await api('/patients', { params: { search: q } });
      setPatients(res.patients || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => loadPatients(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  async function checkDuplicate(phone, nid) {
    if (!phone && !nid) return setDuplicates([]);
    try {
      const res = await api('/patients/check-duplicate', {
        params: { phone: phone?.length >= 6 ? phone : undefined, national_id: nid?.length >= 5 ? nid : undefined },
      });
      setDuplicates(res.matches || []);
    } catch {
      // ignore
    }
  }

  async function openDetail(id) {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const res = await api(`/patients/${id}`);
      setDetail(res);
    } catch (err) {
      toast.error(err.message);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      const res = await api('/patients', {
        method: 'POST',
        body: { ...form, registered_branch_id: form.registered_branch_id || selectedBranchId || undefined },
      });
      toast.success(`Registered unified patient ${res.patient.patient_code}`);
      setCreateOpen(false);
      setDuplicates([]);
      setForm({
        full_name: '', phone: '', email: '', national_id: '', date_of_birth: '',
        gender: 'male', blood_group: 'O+', address: '', allergies: '', chronic_conditions: '',
        registered_branch_id: '',
      });
      loadPatients();
    } catch (err) {
      toast.error(err.message);
    }
  }

  function startEdit(patient) {
    setConflictMsg('');
    setEditForm({
      id: patient.id,
      version: patient.version,
      full_name: patient.full_name || '',
      phone: patient.phone || '',
      email: patient.email || '',
      address: patient.address || '',
      blood_group: patient.blood_group || '',
      allergies: patient.allergies || '',
      chronic_conditions: patient.chronic_conditions || '',
      edit_reason: '',
    });
    setEditOpen(true);
  }

  async function handleUpdate(e) {
    e.preventDefault();
    try {
      const { id, ...payload } = editForm;
      const res = await api(`/patients/${id}`, { method: 'PATCH', body: payload });
      toast.success(`Updated record (now v${res.patient.version})`);
      setEditOpen(false);
      loadPatients();
      if (detail?.patient?.id === id) openDetail(id);
    } catch (err) {
      if (err.status === 409) setConflictMsg(err.message);
      else toast.error(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Centralized Registry"
        title="Patient Management"
        description="Single unified patient ID shared across every branch — preventing duplicate registration and preserving complete longitudinal records."
        actions={
          canWrite && (
            <button onClick={() => setCreateOpen(true)} className="btn-primary">
              <UserPlus className="w-4 h-4" /> Register Patient
            </button>
          )
        }
      />

      <div className="surface-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by Name, PAT ID, Phone, National ID..." className="input-dark pl-9" />
        </div>
        <div className="text-xs text-slate-500">
          Showing <span className="text-slate-900 font-medium">{patients.length}</span> unified records across all branches
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <Spinner label="Loading unified patient records..." />
        ) : patients.length === 0 ? (
          <EmptyState icon={Users} title="No matching patients found" description="Try searching by phone number, patient code, or register a new unified patient." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Patient ID</th>
                  <th className="px-5 py-3.5 font-medium">Name & Contact</th>
                  <th className="px-5 py-3.5 font-medium">Blood / Gender</th>
                  <th className="px-5 py-3.5 font-medium">Origin Branch</th>
                  <th className="px-5 py-3.5 font-medium text-center">Visits / Tests</th>
                  <th className="px-5 py-3.5 font-medium text-right">Due Balance</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => openDetail(p.id)}>
                    <td className="px-5 py-4 font-mono text-xs text-[#199A8E] whitespace-nowrap">
                      {p.patient_code}
                      <span className="ml-2 text-[10px] text-slate-400">v{p.version}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">{p.full_name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{p.phone}</div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 whitespace-nowrap">
                      {p.blood_group || '—'} · <span className="capitalize text-slate-500">{p.gender || '—'}</span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {p.registered_branch_code || 'Central'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center text-xs text-slate-600 tabular-nums">
                      {p.total_visits} / {p.total_tests}
                    </td>
                    <td className="px-5 py-4 text-right text-xs tabular-nums">
                      <span className={Number(p.total_due) > 0 ? 'text-amber-600 font-medium' : 'text-slate-500'}>
                        {formatCurrency(p.total_due)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openDetail(p.id)} className="text-xs text-slate-600 hover:text-slate-900 mr-3">Records</button>
                      {canWrite && (
                        <button onClick={() => startEdit(p)} className="text-xs text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1">
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register Unified Patient" subtitle="Automatically checks existing records across all branches to prevent duplicate IDs.">
        <form onSubmit={handleCreate} className="space-y-4">
          {duplicates.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Possible existing patient found across branches:</div>
                {duplicates.map((m) => (
                  <div key={m.id} className="mt-1">
                    {m.full_name} (<span className="font-mono">{m.patient_code}</span>) — {m.phone} · {m.registered_branch_name}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name" required><input className="input-dark" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Phone Number" required>
              <input className="input-dark" required value={form.phone} onChange={(e) => { setForm({ ...form, phone: e.target.value }); checkDuplicate(e.target.value, form.national_id); }} />
            </Field>
            <Field label="National ID">
              <input className="input-dark" value={form.national_id} onChange={(e) => { setForm({ ...form, national_id: e.target.value }); checkDuplicate(form.phone, e.target.value); }} />
            </Field>
            <Field label="Email"><input type="email" className="input-dark" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Date of Birth"><input type="date" className="input-dark" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Gender">
                <select className="input-dark" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
                </select>
              </Field>
              <Field label="Blood Group">
                <select className="input-dark" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Origin Branch">
              <select className="input-dark" value={form.registered_branch_id} onChange={(e) => setForm({ ...form, registered_branch_id: e.target.value })}>
                <option value="">Current / Default Branch</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Address"><input className="input-dark" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label="Known Allergies"><input className="input-dark" placeholder="e.g. Penicillin" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} /></Field>
            <Field label="Chronic Conditions"><input className="input-dark" placeholder="e.g. Hypertension" value={form.chronic_conditions} onChange={(e) => setForm({ ...form, chronic_conditions: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Register Unified Patient</button>
          </div>
        </form>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Patient Record" subtitle={editForm ? `Optimistic Lock Active — editing record version v${editForm.version}` : ''}>
        {editForm && (
          <form onSubmit={handleUpdate} className="space-y-4">
            {conflictMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex gap-3">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Concurrent Edit Conflict (409)</div>
                  <p className="mt-1">{conflictMsg}</p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name" required><input className="input-dark" required value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} /></Field>
              <Field label="Phone" required><input className="input-dark" required value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></Field>
              <Field label="Email"><input className="input-dark" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></Field>
              <Field label="Blood Group"><input className="input-dark" value={editForm.blood_group} onChange={(e) => setEditForm({ ...editForm, blood_group: e.target.value })} /></Field>
              <Field label="Allergies"><input className="input-dark" value={editForm.allergies} onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })} /></Field>
              <Field label="Chronic Conditions"><input className="input-dark" value={editForm.chronic_conditions} onChange={(e) => setEditForm({ ...editForm, chronic_conditions: e.target.value })} /></Field>
            </div>
            <Field label="Address"><input className="input-dark" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /></Field>
            <Field label="Reason for Change (Logged to Audit Trail)" required>
              <input className="input-dark" required placeholder="e.g. Updated allergy information after consultation" value={editForm.edit_reason} onChange={(e) => setEditForm({ ...editForm, edit_reason: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Versioned Changes</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        size="xl"
        title={detail?.patient ? `${detail.patient.full_name} — ${detail.patient.patient_code}` : 'Patient Record'}
        subtitle={detail?.patient ? `Cross-branch longitudinal medical history · Version v${detail.patient.version}` : ''}
      >
        {detailLoading || !detail ? (
          <Spinner label="Fetching cross-branch medical history..." />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3"><div className="text-slate-500">Phone</div><div className="text-slate-900 mt-1 font-medium">{detail.patient.phone}</div></div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3"><div className="text-slate-500">Blood / Gender</div><div className="text-slate-900 mt-1 font-medium">{detail.patient.blood_group || '—'} · {detail.patient.gender || '—'}</div></div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3"><div className="text-slate-500">Allergies</div><div className="text-rose-700 mt-1 font-medium">{detail.patient.allergies || 'None recorded'}</div></div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3"><div className="text-slate-500">Conditions</div><div className="text-amber-700 mt-1 font-medium">{detail.patient.chronic_conditions || 'None recorded'}</div></div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" /> Appointments Across All Branches ({detail.appointments.length})
              </h3>
              <div className="space-y-2">
                {detail.appointments.length === 0 ? <p className="text-xs text-slate-500">No appointments yet.</p> : detail.appointments.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <span className="font-mono text-[#199A8E] mr-2">{a.appointment_code}</span>
                      <span className="text-slate-900 font-medium">{a.doctor_name}</span>
                      <span className="text-slate-500 ml-2">({a.specialty})</span>
                      <div className="text-slate-500 mt-0.5">{a.branch_name} · {formatDate(a.slot_date)} at {formatTime(a.slot_time)}</div>
                    </div>
                    <Badge status={a.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5" /> Diagnostic History ({detail.diagnostics.length})
              </h3>
              <div className="space-y-2">
                {detail.diagnostics.length === 0 ? <p className="text-xs text-slate-500">No diagnostic orders yet.</p> : detail.diagnostics.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <span className="font-mono text-slate-500 mr-2">{d.order_code}</span>
                      <span className="text-slate-900 font-medium">{d.test_name}</span>
                      <div className="text-slate-500 mt-0.5">{d.branch_name} · {d.result_value || 'Pending result'}</div>
                    </div>
                    <Badge status={d.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-2">
                <Wallet className="w-3.5 h-3.5" /> Invoices ({detail.invoices.length})
              </h3>
              <div className="space-y-2">
                {detail.invoices.length === 0 ? <p className="text-xs text-slate-500">No invoices yet.</p> : detail.invoices.map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <span className="font-mono text-slate-600 mr-2">{i.invoice_code}</span>
                      <span className="text-slate-500">{i.branch_name} · {formatDateTime(i.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-900 font-medium">{formatCurrency(i.total_amount)}</span>
                      <Badge status={i.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

