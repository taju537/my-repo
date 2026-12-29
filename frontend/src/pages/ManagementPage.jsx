import { useEffect, useState } from 'react';
import { Users, Calendar, Activity, Wallet, TestTube2, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { Badge, PageHeader, Spinner, StatCard } from '../components/ui/Primitives';
import { formatCurrency, formatDateTime, humanizeStatus } from '../lib/format';

export default function ManagementPage() {
  const { selectedBranchId } = useBranch();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api('/analytics/dashboard', { params: { branch_id: selectedBranchId || undefined } })
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedBranchId]);

  if (loading || !data) return <Spinner label="Aggregating multi-branch analytics..." />;
  const { kpis, branch_performance, revenue_trend, diagnostic_pipeline, doctor_utilization, recent_alerts } = data;

  return (
    <div>
      <PageHeader
        eyebrow="Executive Intelligence"
        title="Management Analytics"
        description="Real-time operational metrics, branch-wise revenue comparison, diagnostic turnaround, and doctor utilization without manual spreadsheets."
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard label="Unified Patients" value={kpis.total_patients} icon={Users} />
        <StatCard label="Today's Appts" value={kpis.today_appointments} icon={Calendar} accent="sky" />
        <StatCard label="Waiting Now" value={kpis.waiting_now} icon={Activity} accent="amber" />
        <StatCard label="Need Reschedule" value={kpis.reschedule_required} icon={AlertTriangle} accent="rose" />
        <StatCard label="Lab Review Queue" value={kpis.awaiting_approval} icon={TestTube2} accent="amber" />
        <StatCard label="Net Collected" value={formatCurrency(kpis.net_collected)} icon={Wallet} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="surface-card p-6">
          <div className="mb-4"><h2 className="text-sm font-semibold text-slate-900">7-Day Revenue vs Collections</h2><p className="text-xs text-slate-500">Live PostgreSQL invoice ledger</p></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenue_trend.map((r) => ({ ...r, billed: Number(r.billed), collected: Number(r.collected) }))}>
                <defs><linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#199A8E" stopOpacity={0.35} /><stop offset="95%" stopColor="#199A8E" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day_label" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 12 }} />
                <Area type="monotone" dataKey="billed" name="Billed (৳)" stroke="#64748b" fill="transparent" strokeWidth={1.5} />
                <Area type="monotone" dataKey="collected" name="Collected (৳)" stroke="#199A8E" fill="url(#colGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="mb-4"><h2 className="text-sm font-semibold text-slate-900">Branch-Wise Net Revenue</h2><p className="text-xs text-slate-500">Cross-branch financial performance</p></div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branch_performance.map((b) => ({ ...b, net_revenue: Number(b.net_revenue), outstanding: Number(b.outstanding) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="net_revenue" name="Collected (৳)" fill="#199A8E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="outstanding" name="Outstanding (৳)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200"><h2 className="text-sm font-semibold text-slate-900">Doctor Utilization & Availability</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr><th className="px-5 py-3">Doctor</th><th className="px-5 py-3">Branch</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Appts</th><th className="px-5 py-3 text-right">Active Queue</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctor_utilization.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3"><div className="font-medium text-slate-900">{d.full_name}</div><div className="text-slate-500">{d.specialty}</div></td>
                    <td className="px-5 py-3 font-mono text-slate-500">{d.branch_code}</td>
                    <td className="px-5 py-3"><Badge status={d.availability_status} /></td>
                    <td className="px-5 py-3 text-right font-mono text-slate-700">{d.total_appts}</td>
                    <td className="px-5 py-3 text-right font-mono text-[#199A8E]">{d.active_queue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="surface-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Diagnostic Sample Pipeline</h2>
            <div className="space-y-2.5">
              {diagnostic_pipeline.map((p) => (
                <div key={p.status} className="flex items-center justify-between text-xs"><span className="text-slate-600">{humanizeStatus(p.status)}</span><Badge status={p.status}>{p.count}</Badge></div>
              ))}
            </div>
          </div>
          <div className="surface-card p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Operational Alerts</h2>
            <div className="space-y-2.5">
              {recent_alerts.map((a) => (
                <div key={a.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-medium text-slate-700">{a.title}</div>
                  <div className="text-slate-500 mt-1 line-clamp-2">{a.message}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{formatDateTime(a.created_at)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

