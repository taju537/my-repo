import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Mic,
  PhoneOff,
  Video,
  Users,
  Activity,
  TestTube2,
  Wallet,
  TrendingUp,
  Building2,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { HERO_DOCTORS_IMAGE, SHOWCASE_DOCTORS } from '../lib/doctorMedia';
import DoctorAvatar from '../components/DoctorAvatar';

export default function HomePage() {
  const navigate = useNavigate();
  const [pulse, setPulse] = useState(null);
  const [branches, setBranches] = useState([]);
  const [doctors, setDoctors] = useState(SHOWCASE_DOCTORS);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const supportRef = useRef(null);

  useEffect(() => {
    api('/analytics/pulse').then((r) => setPulse(r.pulse)).catch(() => {});
    api('/branches').then((r) => setBranches(r.branches || [])).catch(() => {});
    api('/doctors')
      .then((r) => {
        if (r.doctors?.length) setDoctors(r.doctors);
      })
      .catch(() => {});
  }, []);

  const services = [
    {
      title: 'Patient Hub',
      desc: 'One unified patient ID shared across every branch — view appointments, serials, and reports.',
      icon: Users,
      path: '/portal',
      accent: 'bg-[#EEF8F6] text-[#199A8E]',
    },
    {
      title: 'Book Appointment',
      desc: 'Find available doctors and book verified conflict-free slots with instant confirmation.',
      icon: CalendarCheck,
      path: '/doctors',
      accent: 'bg-[#5B4CE6] text-white',
      featured: true,
    },
    {
      title: 'Live Queue Tracker',
      desc: 'Live serial tracking powered by real-time updates so patients never miss their turn.',
      icon: Activity,
      path: '/queue',
      accent: 'bg-[#E5E0FF] text-[#4B3DC9]',
    },
    {
      title: 'Doctor Portal',
      desc: 'Separate clinical workspace for doctors to manage queues, patients, and lab approvals.',
      icon: TestTube2,
      path: '/doctor/login',
      accent: 'bg-sky-50 text-sky-600',
    },
    {
      title: 'Online Billing',
      desc: 'Transparent consultation fees, discounts, and digital receipts during checkout.',
      icon: Wallet,
      path: '/doctors',
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      title: 'Admin Control Center',
      desc: 'High-security multi-branch analytics, billing ledger, and immutable audit trail.',
      icon: TrendingUp,
      path: '/admin/login',
      accent: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-16">
      {/* Split Hero Section — Matches Image 2 Doctify Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Lavender-to-Yellow Gradient Hero Card */}
        <div className="lg:col-span-6 hero-gradient rounded-[28px] p-7 sm:p-10 lg:p-12 flex flex-col justify-between min-h-[460px] lg:min-h-[540px] border border-white/70 shadow-soft">
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-slate-400/40 bg-white/40 backdrop-blur-sm text-xs font-medium text-slate-700">
              <span className="w-1.5 h-1.5 rounded-full bg-[#199A8E]" />
              24/7 Services Available
            </span>

            <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1A1A14] leading-[1.08]">
              Your Health, Our Technology. Trusted Doctors at Your Fingertips.
            </h1>

            <p className="mt-5 text-sm sm:text-base text-slate-600 max-w-md leading-relaxed">
              Whether in person or online, MedCore connects you with certified, compassionate
              healthcare specialists across branches — quickly, safely, and effortlessly.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={() => navigate('/doctors')}
                className="inline-flex items-center gap-2.5 bg-[#5B4CE6] text-white text-sm font-semibold px-6 py-3 rounded-full hover:bg-[#4B3DC9] transition-all shadow-md shadow-[#5B4CE6]/25"
              >
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <CalendarCheck className="w-3 h-3" />
                </span>
                Book Appointment
              </button>

              <button
                onClick={() => supportRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2.5 bg-white/60 backdrop-blur-sm border border-slate-900/20 text-slate-900 text-sm font-semibold px-5 py-3 rounded-full hover:bg-white transition-colors"
              >
                See How It Works
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Floating Stat & Live Queue Callout Chips */}
          <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="bg-white/90 backdrop-blur-md rounded-2xl p-3.5 shadow-card flex items-center gap-3">
              <div className="flex -space-x-2">
                {doctors.slice(0, 3).map((d, idx) => (
                  <DoctorAvatar
                    key={d.id}
                    doctor={d}
                    index={idx}
                    size="xs"
                    shape="circle"
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
              <div className="text-xs leading-tight">
                <div className="font-bold text-slate-900">
                  {pulse ? `${pulse.total_doctors}+` : '6+'} Specialists
                </div>
                <div className="text-slate-500">across {branches.length || 3} branches</div>
              </div>
            </div>

            <button
              onClick={() => navigate('/queue')}
              className="bg-white/90 backdrop-blur-md rounded-2xl px-4 py-3 shadow-card flex items-center gap-3 hover:bg-white transition-colors"
            >
              <DoctorAvatar doctor={doctors[0]} index={0} size="xs" shape="circle" />
              <div className="text-left text-xs pr-2">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#199A8E] animate-pulse" />
                  Live Queue Ready
                </div>
                <div className="text-slate-500">
                  {pulse ? `${pulse.active_queue} waiting right now` : 'Track serial live'}
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-[#EEF8F6] text-[#199A8E] flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Right Clean Doctors Photo Card */}
        <div className="lg:col-span-6 relative rounded-[28px] overflow-hidden bg-gradient-to-br from-[#EDF2F7] via-[#E2EBF3] to-[#DCE8F2] min-h-[380px] lg:min-h-[540px] border border-slate-200/70 shadow-soft flex items-end justify-center">
          {!heroImgFailed ? (
            <img
              src={HERO_DOCTORS_IMAGE}
              alt="MedCore Healthcare Specialists"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center">
              <div className="flex -space-x-4 mb-5">
                {doctors.slice(0, 3).map((d, i) => (
                  <DoctorAvatar
                    key={d.id}
                    doctor={d}
                    index={i}
                    size="xl"
                    shape="circle"
                    className="ring-4 ring-white shadow-lg"
                  />
                ))}
              </div>
              <h3 className="text-xl font-bold text-slate-900">Trusted Clinical Team</h3>
              <p className="text-sm text-slate-600 mt-1 max-w-xs">
                Cardiology, Internal Medicine, Pediatrics, Orthopedics, Gynecology & Neurology.
              </p>
            </div>
          )}

          {/* Subtle gradient vignette */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-900/20 to-transparent" />

          {/* Floating consultation call controls (mirrors Image 2) */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2.5 rounded-full bg-white/85 backdrop-blur-md shadow-lg border border-white">
            <button
              onClick={() => navigate('/doctors')}
              title="Browse Doctors"
              className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors"
            >
              <Video className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/queue')}
              title="Live Queue Status"
              className="w-12 h-12 rounded-full bg-rose-500 text-white hover:bg-rose-600 flex items-center justify-center shadow-md transition-colors"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
            <button
              onClick={() => navigate('/portal')}
              title="Patient Portal"
              className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Medical Support for Every Need (Matches Image 2 second band) */}
      <section ref={supportRef} className="space-y-10">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Medical Support for Every Need
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-3 leading-relaxed">
            Comprehensive healthcare services designed to meet all your clinical, diagnostic,
            queue tracking, and billing needs with convenience and expertise.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((srv) => {
            const Icon = srv.icon;
            return (
              <button
                key={srv.title}
                onClick={() => navigate(srv.path)}
                className={`text-left p-6 rounded-[24px] border transition-all duration-200 group hover:-translate-y-0.5 ${
                  srv.featured
                    ? 'bg-[#5B4CE6] text-white border-[#5B4CE6] shadow-lg shadow-[#5B4CE6]/20'
                    : 'bg-white border-slate-200/80 hover:border-[#199A8E]/40 hover:shadow-card'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${
                    srv.featured ? 'bg-white/20 text-white' : srv.accent
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`text-lg font-bold ${srv.featured ? 'text-white' : 'text-slate-900'}`}>
                    {srv.title}
                  </h3>
                  <ArrowUpRight
                    className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      srv.featured ? 'text-white/80' : 'text-slate-400 group-hover:text-[#199A8E]'
                    }`}
                  />
                </div>
                <p
                  className={`text-sm mt-2 leading-relaxed ${
                    srv.featured ? 'text-indigo-100' : 'text-slate-500'
                  }`}
                >
                  {srv.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Top Specialists Strip */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#199A8E]">
              Featured Specialists
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Top Rated Doctors
            </h2>
          </div>
          <button
            onClick={() => navigate('/doctors')}
            className="text-sm font-semibold text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1"
          >
            See all doctors <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {doctors.slice(0, 4).map((doc, idx) => (
            <button
              key={doc.id}
              onClick={() => navigate(`/doctors/${doc.id}`, { state: { doctor: doc } })}
              className="surface-card p-5 text-left hover:border-[#199A8E]/50 hover:shadow-card transition-all group"
            >
              <div className="flex justify-center mb-4">
                <DoctorAvatar
                  doctor={doc}
                  index={idx}
                  size="lg"
                  shape="circle"
                  className="ring-4 ring-[#E8F3F1] group-hover:ring-[#199A8E]/30 transition-all"
                />
              </div>
              <h3 className="text-base font-bold text-slate-900 truncate">{doc.full_name}</h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate">{doc.specialty}</p>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F3F1] text-[#199A8E] font-semibold">
                  <Star className="w-3 h-3 fill-[#199A8E]" /> 4.{(idx % 3) + 7}
                </span>
                <span className="font-semibold text-slate-700">{formatCurrency(doc.consultation_fee)}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Connected Branches & Trust Strip */}
      <section className="mint-banner rounded-[28px] p-7 sm:p-10 border border-[#C4E4DF]/70">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#116961] uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-[#199A8E]" />
              Unified Multi-Branch Network
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
              Early protection for your family health
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              One patient ID works seamlessly across every MedCore branch — access live queue
              serials, approved lab reports, and transparent billing anytime.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={() => navigate('/portal')} className="btn-primary">
                Open Patient Home
              </button>
              <button onClick={() => navigate('/login')} className="btn-secondary">
                Staff Workspace
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 lg:w-80">
            {(branches.length
              ? branches
              : [
                  { id: '1', code: 'BR-DHK', name: 'MedCore Central — Dhanmondi', city: 'Dhaka' },
                  { id: '2', code: 'BR-UTT', name: 'MedCore North — Uttara', city: 'Dhaka' },
                  { id: '3', code: 'BR-CTG', name: 'MedCore Coastal — Agrabad', city: 'Chattogram' },
                ]
            ).map((b) => (
              <div
                key={b.id}
                className="bg-white/90 rounded-2xl px-4 py-3 border border-[#C4E4DF]/60 flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{b.name}</div>
                  <div className="text-[11px] text-slate-500">{b.code} · {b.city}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
