import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Stethoscope,
  TestTube2,
  Building2,
  Activity,
  Star,
  MapPin,
  Calendar,
  FileText,
  Bookmark,
  Printer,
  ChevronRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  BANNER_DOCTOR_IMAGE,
  HEALTH_ARTICLES,
  SHOWCASE_DOCTORS,
  getDoctorVisual,
} from '../lib/doctorMedia';
import DoctorAvatar from '../components/DoctorAvatar';
import { Badge } from '../components/ui/Primitives';
import { formatDate, formatTime } from '../lib/format';

export default function PatientHomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState(SHOWCASE_DOCTORS);
  const [portalData, setPortalData] = useState(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  useEffect(() => {
    api('/doctors')
      .then((res) => {
        if (res.doctors?.length) setDoctors(res.doctors);
      })
      .catch(() => {});

    if (user && user.role === 'patient') {
      api('/portal/me')
        .then((res) => setPortalData(res))
        .catch(() => {});
    }
  }, [user]);

  const categories = [
    { label: 'Doctor', icon: Stethoscope, to: '/doctors' },
    { label: 'Lab Tests', icon: TestTube2, to: user ? '/diagnostics' : '/login' },
    { label: 'Branches', icon: Building2, to: '/doctors' },
    { label: 'Live Queue', icon: Activity, to: '/queue' },
  ];

  function handleSearch(e) {
    e.preventDefault();
    navigate(`/doctors${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Header Row (Matches Image 3, expanded gracefully for web!) */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101623] leading-tight">
            Find your desired <br className="sm:hidden" />
            health solution
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {portalData?.patient
              ? `Welcome back, ${portalData.patient.full_name} · ID ${portalData.patient.patient_code}`
              : 'Book verified doctors, track live serials, and access reports across all branches.'}
          </p>
        </div>
        <button
          onClick={() => navigate(user ? '/appointments' : '/queue')}
          className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#199A8E] hover:text-[#199A8E] transition-colors shadow-soft shrink-0"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
        </button>
      </div>

      {/* Rounded Pill Search Bar */}
      <form onSubmit={handleSearch} className="relative max-w-2xl">
        <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search doctor, specialty, tests, reports..."
          className="w-full bg-white border border-slate-200 rounded-full pl-12 pr-28 py-3.5 text-sm text-slate-800 placeholder-slate-400 shadow-soft focus:outline-none focus:border-[#199A8E] focus:ring-2 focus:ring-[#199A8E]/15"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-[#199A8E] text-white text-xs font-semibold px-5 py-2.5 rounded-full hover:bg-[#148277] transition-colors"
        >
          Search
        </button>
      </form>

      {/* 4 Quick Service Icon Tiles */}
      <div className="grid grid-cols-4 gap-3 sm:gap-5 max-w-2xl">
        {categories.map((cat) => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.label}
              onClick={() => navigate(cat.to)}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-slate-100 shadow-soft flex items-center justify-center text-[#199A8E] group-hover:bg-[#E8F3F1] group-hover:border-[#C4E4DF] group-hover:-translate-y-0.5 transition-all">
                <Icon className="w-7 h-7 stroke-[1.8]" />
              </div>
              <span className="text-xs sm:text-sm font-medium text-slate-600 group-hover:text-[#199A8E]">
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid — Full Width on Desktop, Stacked on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-8">
          {/* Soft Mint Promo Banner (Matches Image 3) */}
          <div className="mint-banner rounded-3xl px-6 sm:px-8 pt-6 sm:pt-7 pb-0 sm:pb-0 flex items-center justify-between gap-4 border border-[#C4E4DF]/60 overflow-hidden shadow-soft">
            <div className="pb-6 sm:pb-7 max-w-sm">
              <h2 className="text-xl sm:text-2xl font-bold text-[#101623] leading-snug">
                Early protection for your family health
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 hidden sm:block">
                Schedule routine checkups and diagnostic panels online with zero waiting-room guesswork.
              </p>
              <button
                onClick={() => navigate('/doctors')}
                className="mt-4 bg-[#199A8E] text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-full hover:bg-[#148277] transition-colors shadow-sm"
              >
                Learn more
              </button>
            </div>

            {!bannerImgFailed && (
              <div className="w-32 sm:w-44 h-36 sm:h-48 shrink-0 self-end rounded-t-full overflow-hidden bg-white/60 border-4 border-white/80">
                <img
                  src={BANNER_DOCTOR_IMAGE}
                  alt="Healthcare specialist"
                  onError={() => setBannerImgFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            )}
          </div>

          {/* Top Doctor Section (Horizontal scroll on mobile, 3-col grid on web) */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-[#101623]">Top Doctor</h2>
              <button
                onClick={() => navigate('/doctors')}
                className="text-xs sm:text-sm font-semibold text-[#199A8E] hover:text-[#116961]"
              >
                See all
              </button>
            </div>

            <div className="flex sm:grid sm:grid-cols-2 md:grid-cols-3 gap-4 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
              {doctors.slice(0, 6).map((doc, idx) => {
                const vis = getDoctorVisual(doc, idx);
                return (
                  <button
                    key={doc.id}
                    onClick={() => navigate(`/doctors/${doc.id}`, { state: { doctor: doc } })}
                    className="min-w-[165px] sm:min-w-0 bg-white border border-slate-200/80 rounded-2xl p-4 text-left hover:border-[#199A8E]/50 hover:shadow-card transition-all shrink-0"
                  >
                    <div className="flex justify-center mb-3">
                      <DoctorAvatar
                        doctor={doc}
                        index={idx}
                        size="md"
                        shape="circle"
                        className="ring-4 ring-[#F1F8F7]"
                      />
                    </div>
                    <h3 className="text-sm font-bold text-[#101623] truncate">{doc.full_name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{doc.specialty}</p>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#E8F3F1] text-[#199A8E] font-semibold">
                        <Star className="w-3 h-3 fill-[#199A8E]" /> {vis.rating}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-slate-400 truncate">
                        <MapPin className="w-3 h-3 shrink-0" /> {vis.distance}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Health Articles */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-[#101623]">Health articles</h2>
              <button
                onClick={() => navigate('/queue')}
                className="text-xs sm:text-sm font-semibold text-[#199A8E] hover:text-[#116961]"
              >
                See all
              </button>
            </div>
            <div className="space-y-3">
              {HEALTH_ARTICLES.map((art) => (
                <div
                  key={art.id}
                  className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-4 hover:border-[#C4E4DF] transition-colors"
                >
                  <div className="w-16 h-16 rounded-2xl bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center shrink-0">
                    <FileText className="w-7 h-7" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-[#101623] line-clamp-2">{art.title}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {art.date} · {art.readTime}
                    </div>
                  </div>
                  <Bookmark className="w-4 h-4 text-[#199A8E] shrink-0" />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Companion Sidebar (Desktop Web Experience for Live Queue, Appts & Reports) */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Quick Live Queue Lookup Card */}
          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#199A8E]" /> Live Serial Tracker
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#199A8E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#199A8E] animate-pulse" /> LIVE
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Leaving the waiting room? Track your doctor&apos;s current serial remotely in real time.
            </p>
            <button onClick={() => navigate('/queue')} className="btn-primary w-full text-xs">
              Open Live Queue Board <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Authenticated Patient Appointments */}
          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#199A8E]" /> My Appointments
              </h3>
              {user && (
                <button
                  onClick={() => navigate('/appointments')}
                  className="text-xs font-semibold text-[#199A8E]"
                >
                  View all
                </button>
              )}
            </div>
            {portalData?.appointments?.length ? (
              <div className="space-y-2.5">
                {portalData.appointments.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 truncate">{a.doctor_name}</span>
                      <Badge status={a.queue_status || a.status} />
                    </div>
                    <div className="text-slate-500">
                      {formatDate(a.slot_date)} at {formatTime(a.slot_time)} · Serial #{a.serial_number}
                    </div>
                    {a.queue_status === 'waiting' && (
                      <div className="text-[#116961] font-medium">
                        {a.patients_ahead} ahead · ~{a.patients_ahead * a.avg_consult_minutes}m wait
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-3">
                {user
                  ? 'No appointments scheduled yet.'
                  : 'Sign in as a patient to view your upcoming serials and diagnostic reports.'}
                {!user && (
                  <button
                    onClick={() => navigate('/login')}
                    className="btn-secondary w-full mt-3 text-xs"
                  >
                    Sign In to Patient Account
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Authenticated Patient Reports */}
          {portalData?.diagnostics?.length > 0 && (
            <div className="surface-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#199A8E]" /> Diagnostic Reports
              </h3>
              <div className="space-y-2.5">
                {portalData.diagnostics.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 truncate">{d.test_name}</span>
                      <Badge status={d.status} />
                    </div>
                    <div className="text-slate-500 font-mono">{d.order_code}</div>
                    {['approved', 'delivered'].includes(d.status) && (
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 text-[#199A8E] font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Report
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
