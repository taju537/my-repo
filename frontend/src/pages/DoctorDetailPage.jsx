import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  MoreVertical,
  Star,
  MapPin,
  MessageCircle,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import { SHOWCASE_DOCTORS, getDoctorVisual } from '../lib/doctorMedia';
import DoctorAvatar from '../components/DoctorAvatar';
import { Badge } from '../components/ui/Primitives';
import { formatCurrency } from '../lib/format';

function buildNextDays(count = 7) {
  const days = [];
  const weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    days.push({
      iso: d.toISOString().slice(0, 10),
      dayName: weekdayFmt.format(d),
      dayNum: d.getDate(),
      fullLabel: d.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    });
  }
  return days;
}

const FALLBACK_SLOTS = [
  { time: '09:00', available: false },
  { time: '10:00', available: true },
  { time: '11:00', available: false },
  { time: '13:00', available: false },
  { time: '14:00', available: true },
  { time: '15:00', available: true },
  { time: '16:00', available: true },
  { time: '19:00', available: true },
  { time: '20:00', available: false },
];

function format12Hour(hhmm) {
  const [hStr, mStr] = String(hhmm).slice(0, 5).split(':');
  let h = Number(hStr);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr} ${ampm}`;
}

export default function DoctorDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const days = useMemo(() => buildNextDays(7), []);
  const initialDoc =
    location.state?.doctor ||
    SHOWCASE_DOCTORS.find((d) => d.id === id) ||
    SHOWCASE_DOCTORS[0];

  const [doctor, setDoctor] = useState(initialDoc);
  const [selectedDate, setSelectedDate] = useState(days[0].iso);
  const [slots, setSlots] = useState(FALLBACK_SLOTS);
  const [selectedTime, setSelectedTime] = useState('');
  const [expandedAbout, setExpandedAbout] = useState(false);

  useEffect(() => {
    if (!id || id.startsWith('demo-')) return;
    api(`/doctors/${id}`)
      .then((res) => {
        if (res.doctor) setDoctor(res.doctor);
      })
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!doctor?.id || doctor.id.startsWith('demo-')) {
      setSlots(FALLBACK_SLOTS);
      setSelectedTime('14:00');
      return;
    }
    api(`/doctors/${doctor.id}/slots`, { params: { date: selectedDate } })
      .then((res) => {
        const list = res.slots || [];
        setSlots(list.slice(0, 12));
        const firstOpen = list.find((s) => s.available);
        setSelectedTime(firstOpen?.time || '');
      })
      .catch(() => {
        setSlots(FALLBACK_SLOTS);
        setSelectedTime('14:00');
      });
  }, [doctor?.id, selectedDate]);

  const vis = getDoctorVisual(doctor);
  const activeDay = days.find((d) => d.iso === selectedDate) || days[0];

  function goToBooking() {
    if (!selectedTime) return;
    navigate(`/book/${doctor.id}`, {
      state: {
        doctor,
        slotDate: selectedDate,
        slotDateLabel: activeDay.fullLabel,
        slotTime: selectedTime,
        slotTimeLabel: format12Hour(selectedTime),
      },
    });
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12">
      {/* Top Bar — Matches Image 5 "Doctor Detail" */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate('/doctors')}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#199A8E] hover:text-[#199A8E]"
          aria-label="Back to doctors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg sm:text-xl font-bold text-[#101623]">Doctor Detail</h1>
        <button
          onClick={() => navigate('/queue')}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600"
          aria-label="Queue status"
        >
          <MoreVertical className="w-5 h-5" />
        </button>
      </div>

      <div className="surface-card p-5 sm:p-8 space-y-7">
        {/* Doctor Header Card */}
        <div className="flex items-center gap-5">
          <DoctorAvatar doctor={doctor} size="xl" shape="rounded" className="shadow-sm" />
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-[#101623]">{doctor.full_name}</h2>
            <p className="text-sm text-slate-400 font-medium">{doctor.specialty}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F3F1] text-[#199A8E] text-xs font-semibold">
                <Star className="w-3.5 h-3.5 fill-[#199A8E]" /> {vis.rating}
              </span>
              <Badge status={doctor.availability_status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> {vis.distance} · {doctor.branch_name || 'MedCore Central'}
              </span>
              <span className="font-bold text-slate-900">
                Fee: {formatCurrency(doctor.consultation_fee)}
              </span>
            </div>
          </div>
        </div>

        {doctor.unavailable_reason && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Schedule Alert</div>
              <p className="mt-0.5">{doctor.unavailable_reason}</p>
            </div>
          </div>
        )}

        {/* About */}
        <div>
          <h3 className="text-base font-bold text-[#101623] mb-2">About</h3>
          <p className={`text-sm text-slate-500 leading-relaxed ${expandedAbout ? '' : 'line-clamp-3'}`}>
            {vis.about} Consultation room: {doctor.room_number || '302'}. Average session time:{' '}
            {doctor.avg_consult_minutes || 15} minutes.
          </p>
          <button
            onClick={() => setExpandedAbout((v) => !v)}
            className="text-sm font-semibold text-[#199A8E] mt-1 hover:underline"
          >
            {expandedAbout ? 'Show less' : 'Read more'}
          </button>
        </div>

        {/* Date Picker Pills (Matches Image 5 Mon 21, Tue 22, Wed 23 active teal) */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Select Date
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
            {days.map((d) => {
              const active = d.iso === selectedDate;
              return (
                <button
                  key={d.iso}
                  onClick={() => setSelectedDate(d.iso)}
                  className={`min-w-[64px] py-3.5 px-3 rounded-2xl border flex flex-col items-center justify-center transition-all shrink-0 ${
                    active
                      ? 'bg-[#199A8E] text-white border-[#199A8E] shadow-float'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-[#199A8E]/60'
                  }`}
                >
                  <span className={`text-[11px] font-medium ${active ? 'text-teal-50' : 'text-slate-400'}`}>
                    {d.dayName}
                  </span>
                  <span className="text-lg font-bold mt-0.5 tabular-nums">{d.dayNum}</span>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-slate-100" />

        {/* Time Slot Pill Grid (3 columns on mobile & 4 columns on web, matching Image 5) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Available Time Slots
            </span>
            <span className="text-[11px] text-slate-400">
              Gray = booked/unavailable
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {slots.map((s) => {
              const active = selectedTime === s.time;
              return (
                <button
                  key={s.time}
                  disabled={!s.available}
                  onClick={() => setSelectedTime(s.time)}
                  className={`py-3 px-2 rounded-full border text-xs sm:text-sm font-medium transition-all ${
                    active
                      ? 'bg-[#199A8E] text-white border-[#199A8E] font-semibold shadow-float'
                      : s.available
                      ? 'bg-white text-slate-700 border-[#C4E4DF] hover:border-[#199A8E] hover:text-[#199A8E]'
                      : 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                  }`}
                >
                  {format12Hour(s.time)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Row (Chat/Queue + Book Appointment Pill Button) */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={() => navigate('/queue')}
            title="Track live queue for this doctor"
            className="w-14 h-14 rounded-2xl bg-[#E8F3F1] text-[#199A8E] hover:bg-[#d5ebe7] flex items-center justify-center shrink-0 transition-colors"
          >
            <MessageCircle className="w-6 h-6" />
          </button>
          <button
            disabled={!selectedTime}
            onClick={goToBooking}
            className="flex-1 h-14 rounded-full bg-[#199A8E] text-white font-semibold text-base hover:bg-[#148277] transition-all shadow-float disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Book Appointment
          </button>
        </div>
      </div>
    </div>
  );
}
