import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Calendar,
  TestTube2,
  Wallet,
  TrendingUp,
  ArrowDown,
  ShieldCheck,
  Building2,
  Activity,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { useAuth } from '../context/AuthContext';

export default function OverviewPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pulse, setPulse] = useState(null);
  const [branches, setBranches] = useState([]);
  const pulseRef = useRef(null);

  useEffect(() => {
    api('/analytics/pulse').then((res) => setPulse(res.pulse)).catch(() => {});
    api('/branches').then((res) => setBranches(res.branches || [])).catch(() => {});
  }, []);

  const modules = [
    {
      title: 'Patient Management',
      subtitle: 'Registration and records',
      icon: Users,
      path: user ? '/patients' : '/login',
      metric: pulse ? `${pulse.total_patients} unified records` : 'Single global ID',
    },
    {
      title: 'Appointments',
      subtitle: 'Booking and scheduling',
      icon: Calendar,
      path: user ? '/appointments' : '/login',
      metric: pulse ? `${pulse.today_appointments} scheduled today` : 'Zero double-booking',
    },
    {
      title: 'Queue Management',
      subtitle: 'Live serial tracking',
      icon: Users,
      path: '/queue',
      metric: pulse ? `${pulse.active_queue} active in queue` : 'Real-time SSE stream',
    },
    {
      title: 'Diagnostics',
      subtitle: 'Tests and reports',
      icon: TestTube2,
      path: user ? '/diagnostics' : '/login',
      metric: pulse ? `${pulse.pending_diagnostics} in lab · ${pulse.reports_ready} ready` : 'Approval workflow',
    },
    {
      title: 'Billing & Finance',
      subtitle: 'Payments and refunds',
      icon: Wallet,
      path: user ? '/billing' : '/login',
      metric: pulse ? `${formatCurrency(pulse.net_revenue)} net collected` : 'Audited ledger',
    },
    {
      title: 'Management',
      subtitle: 'Reports and analytics',
      icon: TrendingUp,
      path: user ? '/management' : '/login',
      metric: pulse ? `${pulse.branches} active branches` : 'Live insights',
    },
  ];

  return (
    <div className="space-y-10 pb-12">
      <section className="relative rounded-2xl border border-[#222222] bg-[#040404] px-6 sm:px-12 pt-10 pb-16 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Proposed system
            </h1>
            <p className="text-xs sm:text-sm font-medium uppercase tracking-[0.14em] text-neutral-400 mt-3">
              Centralized Healthcare Management Platform
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/queue')} className="btn-secondary text-xs py-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Track Live Serial
            </button>
            {!user && (
              <button onClick={() => navigate('/login')} className="btn-primary text-xs py-1.5">
                Sign In
              </button>
            )}
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-12 max-w-4xl mx-auto">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.title}
                onClick={() => navigate(mod.path)}
                className="group flex flex-col items-center text-center p-6 rounded-2xl border border-transparent hover:border-[#242424] hover:bg-[#0b0b0b] transition-all duration-200"
              >
                <Icon className="w-8 h-8 text-white mb-4 stroke-[1.6] group-hover:scale-105 group-hover:text-emerald-400 transition-all" />
                <h2 className="text-xl font-semibold tracking-tight text-white flex items-center gap-1.5">
                  {mod.title}
                  <ArrowUpRight className="w-4 h-4 text-neutral-600 opacity-0 group-hover:opacity-100 group-hover:text-emerald-400 transition-all" />
                </h2>
                <p className="text-sm text-neutral-400 mt-1.5">{mod.subtitle}</p>
                <span className="mt-3 text-[11px] font-mono text-neutral-500 group-hover:text-neutral-300 transition-colors">
                  {mod.metric}
                </span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => pulseRef.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label="Scroll to live platform metrics"
          className="absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 z-10 w-12 h-12 rounded-full bg-[#0c0c0c] border border-[#2c2c2c] flex items-center justify-center text-white hover:border-emerald-500/70 hover:text-emerald-400 transition-colors shadow-xl"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
      </section>

      <section ref={pulseRef} className="rounded-2xl border border-[#222222] bg-[#161616]/50 p-6 sm:p-8 pt-10 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-1.5 rounded-b-full bg-emerald-500" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-emerald-400 font-medium flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live Multi-Branch Status
            </div>
            <h2 className="text-xl font-semibold text-white mt-1">
              Connected Branches & Core Guarantees
            </h2>
          </div>
          {user && ['admin', 'branch_manager', 'accountant', 'pathologist'].includes(user.role) && (
            <button onClick={() => navigate('/audit')} className="btn-secondary text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Open Audit Trail
            </button>
          )}
        </div>

        {pulse && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-[#0a0a0a] border border-[#222222] rounded-xl p-4">
              <div className="text-xs text-neutral-500 uppercase tracking-wider">Doctors Available</div>
              <div className="text-2xl font-semibold text-white mt-1 tabular-nums">
                {pulse.doctors_available}
                <span className="text-sm text-neutral-500 font-normal"> / {pulse.total_doctors}</span>
              </div>
            </div>
            <div className="bg-[#0a0a0a] border border-[#222222] rounded-xl p-4">
              <div className="text-xs text-neutral-500 uppercase tracking-wider">Live Queue Wait</div>
              <div className="text-2xl font-semibold text-emerald-400 mt-1 tabular-nums">{pulse.active_queue}</div>
            </div>
            <div className="bg-[#0a0a0a] border border-[#222222] rounded-xl p-4">
              <div className="text-xs text-neutral-500 uppercase tracking-wider">Reports Ready</div>
              <div className="text-2xl font-semibold text-white mt-1 tabular-nums">{pulse.reports_ready}</div>
            </div>
            <div className="bg-[#0a0a0a] border border-[#222222] rounded-xl p-4">
              <div className="text-xs text-neutral-500 uppercase tracking-wider">Outstanding Dues</div>
              <div className="text-2xl font-semibold text-amber-400 mt-1 tabular-nums">
                {formatCurrency(pulse.outstanding_balance)}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branches.map((b) => (
            <div key={b.id} className="bg-[#0a0a0a] border border-[#222222] rounded-xl p-5 hover:border-[#333333] transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-neutral-300 text-xs font-mono">
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  {b.code}
                </div>
                <span className="text-[11px] text-neutral-500">{b.city}</span>
              </div>
              <h3 className="text-sm font-semibold text-white mt-2">{b.name}</h3>
              <p className="text-xs text-neutral-500 mt-1 line-clamp-1">{b.address}</p>
              <div className="flex items-center justify-between text-xs text-neutral-400 mt-4 pt-3 border-t border-[#1c1c1c]">
                <span>{b.doctor_count} Doctors</span>
                <span>{b.today_appointments} Today&apos;s Appts</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
          {[
            ['Double-Book Prevention', 'PostgreSQL partial unique index guards every doctor slot transactionally.'],
            ['Optimistic Locking', 'Record versions return 409 Conflict to stop silent multi-staff overwrites.'],
            ['Real-Time SSE Queue', 'Serial changes stream instantaneously to waiting boards & patient trackers.'],
            ['Immutable Audit Trail', 'Every edit, approval, reschedule & refund logs actor, reason, and JSON diff.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-lg border border-[#222222] bg-[#080808] p-3.5">
              <div className="text-xs font-medium text-neutral-200">{title}</div>
              <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

