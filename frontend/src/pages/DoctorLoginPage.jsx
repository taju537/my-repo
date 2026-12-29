import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Stethoscope, LogIn, AlertCircle, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Field } from '../components/ui/Primitives';

export default function DoctorLoginPage() {
  const { loginDoctor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const u = await loginDoctor(email, password);
      toast.success(`Welcome, ${u.full_name}`);
      navigate('/doctor');
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#E8F3F1] via-[#F8FAFC] to-[#E0F2FE] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white px-4 py-2 rounded-full border border-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>

        <div className="bg-white border border-[#C4E4DF] rounded-3xl p-7 sm:p-8 shadow-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center">
              <Stethoscope className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 leading-none">
                Doctor Portal Login
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Verified physicians only — clinical workspace
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Doctor Email" required>
              <input
                type="email"
                className="input-light"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@medcore.health"
              />
            </Field>
            <Field label="Password" required>
              <input
                type="password"
                className="input-light"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </Field>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              <LogIn className="w-4 h-4" />
              {submitting ? 'Verifying...' : 'Sign In to Doctor Panel'}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs font-semibold">
          <Link to="/login" className="text-slate-600 hover:text-[#199A8E] inline-flex items-center gap-1.5">
            <UserCircle2 className="w-3.5 h-3.5" /> Patient Login
          </Link>
          <span className="text-slate-300">|</span>
          <Link to="/admin/login" className="text-slate-700 hover:text-slate-950 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
