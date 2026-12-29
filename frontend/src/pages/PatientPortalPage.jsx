import { useEffect, useState } from 'react';
import { Calendar, TestTube2, Wallet, Bell, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '../lib/format';

export default function PatientPortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/portal/me').then((res) => setData(res)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <Spinner label="Loading your health portal..." />;
  const { patient, appointments, diagnostics, invoices, notifications } = data;

  return (
    <div>
      <PageHeader
        eyebrow={patient ? `Unified ID · ${patient.patient_code}` : 'Self-Service Portal'}
        title={patient ? `Welcome, ${patient.full_name}` : 'Patient Portal'}
        description="Access your live appointment queue position, online diagnostic reports across branches, invoices, and schedule alerts in one place."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Calendar className="w-4 h-4 text-emerald-400" /> My Appointments & Live Queue</h2>
          <div className="space-y-3">
            {appointments.length === 0 ? <p className="text-xs text-neutral-500">No appointments booked yet.</p> : appointments.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-[#080808] border border-[#1f1f1f] text-xs space-y-2">
                <div className="flex items-start justify-between gap-2"><div><div className="font-semibold text-white">{a.doctor_name}</div><div className="text-neutral-500">{a.specialty} · {a.branch_name}</div></div><Badge status={a.queue_status || a.status} /></div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#181818]"><span className="font-mono text-emerald-400">{a.appointment_code} · Serial #{a.serial_number}</span><span className="text-neutral-400">{formatDate(a.slot_date)} at {formatTime(a.slot_time)}</span></div>
                {a.queue_status === 'waiting' && <div className="text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-1.5">Now serving: #{a.current_serial || '—'} · {a.patients_ahead} patient(s) ahead (~{a.patients_ahead * a.avg_consult_minutes}m wait)</div>}
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><TestTube2 className="w-4 h-4 text-sky-400" /> My Diagnostic Reports</h2>
          <div className="space-y-3">
            {diagnostics.length === 0 ? <p className="text-xs text-neutral-500">No diagnostic reports yet.</p> : diagnostics.map((d) => (
              <div key={d.id} className="p-4 rounded-xl bg-[#080808] border border-[#1f1f1f] text-xs space-y-2">
                <div className="flex items-start justify-between gap-2"><div><div className="font-semibold text-white">{d.test_name}</div><div className="text-neutral-500 font-mono">{d.order_code} · {d.branch_name}</div></div><Badge status={d.status} /></div>
                {d.result_value && <div className="text-neutral-200 bg-[#101010] border border-[#222222] rounded-lg p-2.5"><div className="font-medium text-emerald-300">{d.result_value}</div><div className="text-neutral-400 mt-0.5">{d.result_summary}</div></div>}
                {['approved', 'delivered'].includes(d.status) && <button onClick={() => window.print()} className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"><Printer className="w-3.5 h-3.5" /> Print Official Report</button>}
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Wallet className="w-4 h-4 text-amber-400" /> My Billing History</h2>
          <div className="space-y-2.5">
            {invoices.map((i) => (
              <div key={i.id} className="p-3.5 rounded-xl bg-[#080808] border border-[#1f1f1f] flex items-center justify-between text-xs">
                <div><div className="font-mono text-white">{i.invoice_code}</div><div className="text-neutral-500">{i.branch_name}</div></div>
                <div className="flex items-center gap-3"><span className="font-mono text-white">{formatCurrency(i.total_amount)}</span><Badge status={i.status} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Bell className="w-4 h-4 text-neutral-300" /> Alerts & Updates</h2>
          <div className="space-y-2.5">
            {notifications.length === 0 ? <p className="text-xs text-neutral-500">No alerts yet.</p> : notifications.map((n) => (
              <div key={n.id} className="p-3.5 rounded-xl bg-[#080808] border border-[#1f1f1f] text-xs">
                <div className="font-medium text-white">{n.title}</div>
                <p className="text-neutral-400 mt-1">{n.message}</p>
                <div className="text-[10px] text-neutral-600 mt-1">{formatDateTime(n.created_at)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

