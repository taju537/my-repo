import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  TrendingUp,
  Users,
  CalendarCheck,
  ListOrdered,
  TestTube2,
  Wallet,
  ShieldCheck,
  Bell,
  Building2,
  LogOut,
  Menu,
  X,
  Check,
  Stethoscope,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';

const ADMIN_NAV = [
  { to: '/admin', label: 'Analytics Overview', icon: TrendingUp, end: true },
  { to: '/admin/patients', label: 'Patients', icon: Users },
  { to: '/admin/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/admin/queue', label: 'Live Queue', icon: ListOrdered },
  { to: '/admin/diagnostics', label: 'Diagnostics', icon: TestTube2 },
  { to: '/admin/billing', label: 'Billing & Finance', icon: Wallet },
  { to: '/admin/audit', label: 'Audit Trail', icon: ShieldCheck },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { branches, selectedBranchId, setSelectedBranchId } = useBranch();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    api('/notifications')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unread_count || 0);
      })
      .catch(() => {});
  }, [user, location.pathname]);

  async function markAllRead() {
    await api('/notifications/mark-all-read', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101623] flex">
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* High-Security Admin Panel Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <Link to="/admin" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 leading-none">Admin Control</div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-indigo-600 font-bold mt-1">
                Secured Session
              </div>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          {/* Admin universal access links to switch to Doctor or Patient panel */}
          <div className="pt-4 mt-4 border-t border-slate-100 space-y-1">
            <div className="px-3 text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-1.5">
              Switch Portal
            </div>
            <Link
              to="/doctor"
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-[#E8F3F1] hover:text-[#116961]"
            >
              <Stethoscope className="w-4 h-4" /> Open Doctor Panel
            </Link>
            <Link
              to="/portal"
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-[#E8F3F1] hover:text-[#116961]"
            >
              <UserCircle2 className="w-4 h-4" /> View Patient Home
            </Link>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{user?.full_name}</div>
              <div className="text-[11px] font-semibold text-indigo-600 mt-0.5">
                Administrator · Verified
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/admin/login');
              }}
              title="Lock & Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-16 px-4 lg:px-8 bg-white/90 backdrop-blur-md border-b border-slate-200/70 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-slate-100">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span className="w-2 h-2 rounded-full bg-indigo-600" />
              <span className="hidden sm:inline">High-Security Admin Control Center</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-[#F8FAFC] border border-slate-200 rounded-full px-3 py-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#199A8E] shrink-0" />
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none max-w-[170px]"
              >
                <option value="">All Branches ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-full bg-[#F8FAFC] border border-slate-200 text-slate-600 hover:text-slate-900"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#199A8E] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[420px] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Security &amp; Ops Alerts ({unreadCount})
                      </span>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="text-[11px] font-semibold text-[#199A8E] flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">No alerts yet.</div>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`p-3.5 text-xs ${!n.is_read ? 'bg-[#EEF8F6]/70' : ''}`}>
                            <div className="font-semibold text-slate-900">{n.title}</div>
                            <p className="text-slate-600 mt-1">{n.message}</p>
                            <div className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6 lg:py-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
