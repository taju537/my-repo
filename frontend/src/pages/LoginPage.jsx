import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, LogIn, UserPlus, Stethoscope, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { useToast } from '../context/ToastContext';
import { Field } from '../components/ui/Primitives';

export default function LoginPage() {
  const { loginPatient, registerPatient } = useAuth();
  const { branches } = useBranch();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    branch_id: '',
    gender: 'male',
    blood_group: 'O+',
  });

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      if (mode === 'login') {
        const u = await loginPatient(form.email, form.password);
        toast.success(`Welcome back, ${u.full_name}`);
        navigate('/portal');
      } else {
        const u = await registerPatient({
          full_name: form.full_name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          branch_id: form.branch_id || undefined,
          gender: form.gender,
          blood_group: form.blood_group,
        });
        toast.success(`Account created! Unified Patient ID: ${u.patient_code}`);
        navigate('/portal');
      }
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen hero-gradient flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white/75 px-4 py-2 rounded-full border border-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>

        {/* Patient-ONLY Authentication Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-7 sm:p-8 shadow-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#5B4CE6] to-[#199A8E] text-white flex items-center justify-center font-bold text-base">
              M
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 leading-none">
                Patient Portal
              </h1>
              <p className="text-xs text-[#199A8E] font-semibold mt-1">
                Book doctors, track serials & view reports
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-full bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMsg(''); }}
              className={`py-2 text-xs font-semibold rounded-full transition-all ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Patient Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setErrorMsg(''); }}
              className={`py-2 text-xs font-semibold rounded-full transition-all ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <Field label="Full Name" required>
                  <input
                    className="input-light"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="Enter your full name"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Phone" required>
                    <input
                      className="input-light"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+880 17..."
                    />
                  </Field>
                  <Field label="Blood Group">
                    <select
                      className="input-light"
                      value={form.blood_group}
                      onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Preferred Branch">
                  <select
                    className="input-light"
                    value={form.branch_id}
                    onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                  >
                    <option value="">Default Branch</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </Field>
              </>
            )}

            <Field label="Email Address" required>
              <input
                type="email"
                className="input-light"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </Field>

            <Field label="Password" required>
              <input
                type="password"
                className="input-light"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
              />
            </Field>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In as Patient'
                : 'Create Patient Account'}
            </button>
          </form>
        </div>

        {/* Separate Portal Selector for Doctor & Admin */}
        <div className="bg-white/80 backdrop-blur-md border border-white rounded-2xl p-4 shadow-soft">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-center mb-3">
            Authorized Personnel? Choose Your Portal
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/doctor/login"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-[#199A8E] hover:text-[#199A8E] transition-colors"
            >
              <Stethoscope className="w-4 h-4" /> Doctor Login
            </Link>
            <Link
              to="/admin/login"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-900 text-white border border-slate-900 text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" /> Admin Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
