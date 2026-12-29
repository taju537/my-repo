import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, Stethoscope, Activity, UserCircle2, Menu, X, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function PublicLayout() {
  const { user, isAdmin, isDoctor, logout } = useAuth();
  const [mobileMenu, setMobileMenu] = useState(false);
  const navigate = useNavigate();

  // Strictly Patient-facing navigation only!
  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/portal', label: 'Patient Hub' },
    { to: '/doctors', label: 'Doctors' },
    { to: '/queue', label: 'Live Queue' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101623] flex flex-col pb-20 md:pb-0">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#5B4CE6] to-[#199A8E] text-white flex items-center justify-center font-bold text-base shadow-sm">
              M
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Med<span className="text-[#5B4CE6]">Core</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `transition-colors ${
                    isActive ? 'text-[#5B4CE6] font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {user ? (
              <>
                {isAdmin && (
                  <button
                    onClick={() => navigate('/admin')}
                    className="px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin Panel
                  </button>
                )}
                {isDoctor && (
                  <button
                    onClick={() => navigate('/doctor')}
                    className="px-4 py-2 rounded-full bg-[#199A8E] text-white text-xs font-semibold hover:bg-[#148277] inline-flex items-center gap-1.5"
                  >
                    <Stethoscope className="w-3.5 h-3.5" /> Doctor Panel
                  </button>
                )}
                <button
                  onClick={() => navigate('/portal')}
                  className="px-4 py-2 rounded-full border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {user.full_name.split(' ')[0]}
                </button>
                <button
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  title="Sign out"
                  className="p-2 rounded-full border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate('/login?mode=register')}
                  className="px-5 py-2 rounded-full border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  Sign up
                </button>
                <button
                  onClick={() => navigate('/login')}
                  className="px-5 py-2 rounded-full bg-[#101623] text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                >
                  Login
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileMenu((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700 bg-white"
            aria-label="Toggle Menu"
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden bg-white border-t border-slate-100 px-4 py-4 space-y-2 shadow-lg">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenu(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isActive ? 'bg-[#E8F3F1] text-[#116961]' : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              {user ? (
                <button
                  onClick={() => {
                    logout();
                    setMobileMenu(false);
                    navigate('/');
                  }}
                  className="btn-secondary flex-1"
                >
                  Sign out
                </button>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setMobileMenu(false);
                      navigate('/login?mode=register');
                    }}
                    className="btn-secondary flex-1"
                  >
                    Sign up
                  </button>
                  <button
                    onClick={() => {
                      setMobileMenu(false);
                      navigate('/login');
                    }}
                    className="btn-primary flex-1"
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 w-full">
        <Outlet />
      </main>

      <footer className="hidden md:block bg-white border-t border-slate-200/70 mt-14">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-7 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#199A8E]" />
            <span className="font-semibold text-slate-800">MedCore Healthcare</span>
            <span>· Patient Self-Service Portal</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/doctors" className="hover:text-[#199A8E]">Find Doctors</Link>
            <Link to="/queue" className="hover:text-[#199A8E]">Live Serial</Link>
            <Link to="/doctor/login" className="hover:text-[#199A8E]">Doctor Login</Link>
            <Link to="/admin/login" className="hover:text-slate-900 font-semibold">Admin Login</Link>
          </div>
        </div>
      </footer>

      <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 h-16 px-2 flex items-center justify-around">
        {[
          { to: '/portal', label: 'Home', icon: Home },
          { to: '/doctors', label: 'Doctors', icon: Stethoscope },
          { to: '/queue', label: 'Queue', icon: Activity },
          { to: user ? '/portal' : '/login', label: 'Account', icon: UserCircle2 },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.label}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
                  isActive ? 'text-[#199A8E]' : 'text-slate-400 hover:text-slate-700'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
