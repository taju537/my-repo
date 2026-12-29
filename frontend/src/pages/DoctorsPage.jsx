import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Search, Star, MapPin, MoreVertical, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { SHOWCASE_DOCTORS, getDoctorVisual } from '../lib/doctorMedia';
import DoctorAvatar from '../components/DoctorAvatar';
import { Badge } from '../components/ui/Primitives';
import { formatCurrency } from '../lib/format';

export default function DoctorsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [doctors, setDoctors] = useState(SHOWCASE_DOCTORS);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [specialty, setSpecialty] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [dbOffline, setDbOffline] = useState(false);

  useEffect(() => {
    api('/doctors')
      .then((res) => {
        if (res.doctors?.length) {
          setDoctors(res.doctors);
          setDbOffline(false);
        }
      })
      .catch(() => {
        setDbOffline(true);
      });
  }, []);

  const specialties = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.specialty)))],
    [doctors]
  );

  const branches = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.branch_code || d.branch_name).filter(Boolean)))],
    [doctors]
  );

  const filtered = useMemo(() => {
    return doctors.filter((d) => {
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        d.full_name.toLowerCase().includes(q) ||
        d.specialty.toLowerCase().includes(q) ||
        (d.branch_name || '').toLowerCase().includes(q);
      const matchSpec = specialty === 'All' || d.specialty === specialty;
      const matchBranch =
        branchFilter === 'All' || d.branch_code === branchFilter || d.branch_name === branchFilter;
      return matchQ && matchSpec && matchBranch;
    });
  }, [doctors, search, specialty, branchFilter]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Top Bar — Matches Image 4 "Top Doctor" */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#199A8E] hover:text-[#199A8E] transition-colors"
          aria-label="Back"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg sm:text-2xl font-bold text-[#101623]">Top Doctor</h1>
        <button
          onClick={() => navigate('/queue')}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:border-[#199A8E]"
          aria-label="More options"
        >
          <MoreVertical className="w-5 h-5" />
        </button>
      </div>

      {dbOffline && (
        <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Preview mode: showing sample doctors because PostgreSQL isn&apos;t connected yet. Update your password in <code className="font-mono font-semibold">backend/.env</code> and run <code className="font-mono font-semibold">npm run db:setup</code> for live booking.
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3 mb-6">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor name, specialty, or branch..."
            className="w-full bg-white border border-slate-200 rounded-full pl-11 pr-4 py-3 text-sm text-slate-800 placeholder-slate-400 shadow-soft focus:outline-none focus:border-[#199A8E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {specialties.map((spec) => (
            <button
              key={spec}
              onClick={() => setSpecialty(spec)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                specialty === spec
                  ? 'bg-[#199A8E] text-white border-[#199A8E]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#199A8E]/50'
              }`}
            >
              {spec}
            </button>
          ))}
          {branches.length > 2 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="ml-auto bg-white border border-slate-200 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#199A8E]"
            >
              {branches.map((b) => (
                <option key={b} value={b}>{b === 'All' ? 'All Branches' : b}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Doctor Cards List (1-col mobile matching Image 4, 2-col crisp grid on desktop!) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((doc, idx) => {
          const vis = getDoctorVisual(doc, idx);
          return (
            <button
              key={doc.id}
              onClick={() => navigate(`/doctors/${doc.id}`, { state: { doctor: doc } })}
              className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 flex items-center gap-4 text-left hover:border-[#199A8E]/60 hover:shadow-card transition-all group"
            >
              <DoctorAvatar
                doctor={doc}
                index={idx}
                size="lg"
                shape="rounded"
                className="w-24 h-24 sm:w-28 sm:h-28 shadow-sm"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-[#101623] truncate group-hover:text-[#199A8E] transition-colors">
                    {doc.full_name}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 font-medium">{doc.specialty}</p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F3F1] text-[#199A8E] text-xs font-semibold">
                    <Star className="w-3 h-3 fill-[#199A8E]" /> {vis.rating}
                  </span>
                  <Badge status={doc.availability_status} />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {vis.distance} · {doc.branch_code || 'Central'}
                  </span>
                  <span className="font-bold text-slate-800 shrink-0">
                    {formatCurrency(doc.consultation_fee)}
                  </span>
                </div>

                {doc.waiting_count > 0 && (
                  <div className="text-[11px] text-amber-600 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {doc.waiting_count} waiting in live queue
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="surface-card p-10 text-center text-sm text-slate-500 mt-4">
          No doctors match your search criteria. Try clearing your filters.
        </div>
      )}
    </div>
  );
}
