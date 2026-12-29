import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ListOrdered,
  Users,
  TestTube2,
  Stethoscope,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DOCTOR_NAV = [
  { to: '/doctor', label: 'My Queue', icon: ListOrdered, end: true },
  { to: '/doctor/appointments', label: 'Appointments & Schedule', icon: CalendarCheck },
  { to: '/doctor/patients', label: 'Patients', icon: Users },
  { to: '/doctor/diagnostics', label: 'Diagnostics & Reports', icon: TestTube2 },
];

export default function DoctorLayout() {
  const { user, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101623] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <Link to="/doctor" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 leading-none">Doctor Panel</div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#199A8E] font-semibold mt-1">
                MedCore Clinical
              </div>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1">
          {DOCTOR_NAV.map((item) => {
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
                      ? 'bg-[#E8F3F1] text-[#116961] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {isAdmin && (
            <div className="pt-4 mt-4 border-t border-slate-100">
              <Link
                to="/admin"
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" /> Back to Admin Panel
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">{user?.full_name}</div>
              <div className="text-[11px] font-semibold text-[#199A8E] mt-0.5 truncate">
                {user?.doctor_specialty || (isAdmin ? 'Admin Preview' : 'Physician')}
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/doctor/login');
              }}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 h-16 px-4 lg:px-8 bg-white/90 backdrop-blur-md border-b border-slate-200/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-slate-100">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="w-2 h-2 rounded-full bg-[#199A8E] animate-pulse" />
              <span>Doctor Clinical Workspace</span>
            </div>
          </div>
          {user?.branch_code && (
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#E8F3F1] text-[#116961]">
              {user.branch_code}
            </span>
          )}
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6 lg:py-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
