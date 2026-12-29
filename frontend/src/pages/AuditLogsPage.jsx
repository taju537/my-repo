import { useEffect, useState } from 'react';
import { ShieldCheck, Search, Eye } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { Badge, EmptyState, Modal, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatDateTime } from '../lib/format';

export default function AuditLogsPage() {
  const { selectedBranchId } = useBranch();
  const [logs, setLogs] = useState([]);
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    setLoading(true);
    api('/audit', { params: { branch_id: selectedBranchId || undefined, entity_type: entityType || undefined, search: search || undefined } })
      .then((res) => setLogs(res.logs || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedBranchId, entityType, search]);

  return (
    <div>
      <PageHeader
        eyebrow="Accountability & Compliance"
        title="Immutable Audit Trail"
        description="Complete record of who modified sensitive data, when it occurred, why it changed, and exact before/after JSON snapshots."
      />

      <div className="surface-card p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actor, entity ID, or reason..." className="input-dark pl-9" />
        </div>
        <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="input-dark w-auto text-xs">
          <option value="">All Entities</option><option value="patient">Patients</option><option value="appointment">Appointments</option><option value="queue_entry">Queue Entries</option><option value="doctor_schedule">Doctor Schedules</option><option value="diagnostic_order">Diagnostics</option><option value="invoice">Billing & Refunds</option><option value="user">Authentication</option>
        </select>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <Spinner label="Loading immutable audit logs..." />
        ) : logs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No audit events matched" description="Sensitive updates will appear here automatically." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <tr><th className="px-5 py-3.5">Timestamp</th><th className="px-5 py-3.5">Actor</th><th className="px-5 py-3.5">Action</th><th className="px-5 py-3.5">Entity</th><th className="px-5 py-3.5">Reason</th><th className="px-5 py-3.5 text-right">Diff</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-500">{formatDateTime(l.created_at)}</td>
                    <td className="px-5 py-3.5"><div className="font-medium text-slate-900">{l.actor_name}</div><div className="text-slate-500 capitalize">{l.actor_role.replace('_', ' ')}</div></td>
                    <td className="px-5 py-3.5"><Badge tone={l.action.includes('REFUND') || l.action.includes('EMERGENCY') ? 'rose' : l.action.includes('APPROVE') ? 'emerald' : 'neutral'}>{l.action}</Badge></td>
                    <td className="px-5 py-3.5 font-mono text-slate-600">{l.entity_type} <span className="text-slate-500">#{String(l.entity_id).slice(0, 14)}</span></td>
                    <td className="px-5 py-3.5 text-slate-500 max-w-xs truncate">{l.reason || '—'}</td>
                    <td className="px-5 py-3.5 text-right"><button onClick={() => setSelected(l)} className="text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> Inspect</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Audit Snapshot — ${selected?.action || ''}`} subtitle={selected ? `${selected.actor_name} (${selected.actor_role}) · ${formatDateTime(selected.created_at)}` : ''}>
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200"><div className="text-slate-500">Reason</div><div className="text-slate-900 mt-1">{selected.reason || 'No reason provided'}</div></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><div className="text-[11px] uppercase tracking-wider text-rose-600 mb-1.5">Before State</div><pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 overflow-x-auto font-mono text-[11px]">{selected.before_state ? JSON.stringify(selected.before_state, null, 2) : 'null'}</pre></div>
              <div><div className="text-[11px] uppercase tracking-wider text-[#199A8E] mb-1.5">After State</div><pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-emerald-800 overflow-x-auto font-mono text-[11px]">{selected.after_state ? JSON.stringify(selected.after_state, null, 2) : 'null'}</pre></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

