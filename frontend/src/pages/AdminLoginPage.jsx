import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, KeyRound, Lock, AlertCircle, UserCircle2, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Field } from '../components/ui/Primitives';

export default function AdminLoginPage() {
  const { loginAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const u = await loginAdmin(email, password, securityCode);
      toast.success(`High-security Admin session verified for ${u.full_name}`);
      navigate('/admin');
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-[#F8FAFC] to-indigo-50 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white px-4 py-2 rounded-full border border-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>

        <div className="bg-white border border-slate-300 rounded-3xl p-7 sm:p-8 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 leading-none">
                Admin Security Gateway
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Restricted control center — multi-factor key required
              </p>
            </div>
          </div>

          <div className="mb-5 p-3 rounded-2xl bg-indigo-50 border border-indigo-100 text-[11px] text-indigo-800 flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              Protected by rate limiting, security key check, 4-hour session expiry &amp; full audit logging.
            </span>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Administrator Email" required>
              <input
                type="email"
                className="input-light"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@medcore.health"
                autoComplete="username"
              />
            </Field>
            <Field label="Password" required>
              <input
                type="password"
                className="input-light"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
              />
            </Field>
            <Field label="Admin Security Key" required hint="From backend/.env">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  className="input-light pl-10 font-mono"
                  required
                  value={securityCode}
                  onChange={(e) => setSecurityCode(e.target.value)}
                  placeholder="Enter security key"
                  autoComplete="off"
                />
              </div>
            </Field>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting ? 'Verifying Security Key...' : 'Verify & Open Admin Panel'}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs font-semibold">
          <Link to="/login" className="text-slate-600 hover:text-[#199A8E] inline-flex items-center gap-1.5">
            <UserCircle2 className="w-3.5 h-3.5" /> Patient Login
          </Link>
          <span className="text-slate-300">|</span>
          <Link to="/doctor/login" className="text-slate-600 hover:text-[#199A8E] inline-flex items-center gap-1.5">
            <Stethoscope className="w-3.5 h-3.5" /> Doctor Login
          </Link>
        </div>
      </div>
    </div>
  );
}
