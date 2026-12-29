import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  Calendar,
  FileEdit,
  Star,
  MapPin,
  CreditCard,
  CheckCircle2,
  Smartphone,
  Banknote,
  Building2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SHOWCASE_DOCTORS, getDoctorVisual } from '../lib/doctorMedia';
import DoctorAvatar from '../components/DoctorAvatar';
import { Modal } from '../components/ui/Primitives';
import { formatCurrency } from '../lib/format';

const PAYMENT_METHODS = [
  { id: 'card', label: 'VISA', sub: 'Credit / Debit Card', icon: CreditCard, badgeColor: 'text-[#1A1F71] italic font-extrabold' },
  { id: 'mobile_banking', label: 'bKash / Nagad', sub: 'Mobile Banking', icon: Smartphone, badgeColor: 'text-[#199A8E] font-bold' },
  { id: 'cash', label: 'Cash at Counter', sub: 'Pay upon arrival', icon: Banknote, badgeColor: 'text-emerald-700 font-bold' },
  { id: 'bank_transfer', label: 'Bank Transfer', sub: 'Direct transfer', icon: Building2, badgeColor: 'text-slate-700 font-bold' },
];

export default function AppointmentPaymentPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const state = location.state || {};
  const doctor =
    state.doctor || SHOWCASE_DOCTORS.find((d) => d.id === id) || SHOWCASE_DOCTORS[0];
  const slotDate = state.slotDate || new Date().toISOString().slice(0, 10);
  const slotDateLabel =
    state.slotDateLabel ||
    new Date(slotDate).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  const slotTime = state.slotTime || '10:00';
  const slotTimeLabel = state.slotTimeLabel || '10:00 AM';

  const [reason, setReason] = useState('Chest pain / routine consultation');
  const [editingReason, setEditingReason] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [methodModal, setMethodModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  const consultationFee = Number(doctor.consultation_fee || 1000);
  const adminFee = 50;
  const discount = 0;
  const total = consultationFee + adminFee - discount;

  const vis = getDoctorVisual(doctor);
  const activeMethod = PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];

  async function handleConfirmBooking() {
    if (!user) {
      toast.info('Please sign in to confirm your appointment and payment.');
      navigate('/login');
      return;
    }

    if (doctor.id.startsWith('demo-')) {
      toast.error('Connect PostgreSQL first (update backend/.env and run npm run db:setup) to save live bookings.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api('/appointments', {
        method: 'POST',
        body: {
          patient_id: user.role === 'patient' ? user.patient_id : undefined,
          doctor_id: doctor.id,
          slot_date: slotDate,
          slot_time: slotTime,
          visit_type: 'consultation',
          reason,
          create_invoice: true,
          admin_fee: adminFee,
          discount_amount: discount,
          pay_now: paymentMethod !== 'cash',
          payment_method: paymentMethod,
        },
      });
      setConfirmation(res);
      toast.success(`Booking confirmed! Serial #${res.appointment.serial_number}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-28 md:pb-12">
      {/* Top Bar — Matches Image 6 "Appointment" */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:border-[#199A8E] hover:text-[#199A8E]"
          aria-label="Back"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg sm:text-xl font-bold text-[#101623]">Appointment</h1>
        <div className="w-10" />
      </div>

      {confirmation ? (
        <div className="surface-card p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-[#E8F3F1] text-[#199A8E] mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-[#101623]">Booking Confirmed!</h2>
            <p className="text-sm text-slate-500 mt-1">
              Your slot with <strong>{doctor.full_name}</strong> is locked and saved to PostgreSQL.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left bg-[#F8FAFC] border border-slate-200 rounded-2xl p-4 text-xs">
            <div>
              <div className="text-slate-400">Appointment Code</div>
              <div className="font-mono font-bold text-[#199A8E] mt-0.5">{confirmation.appointment.appointment_code}</div>
            </div>
            <div>
              <div className="text-slate-400">Live Serial</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">#{confirmation.appointment.serial_number}</div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-slate-400">Invoice</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">{confirmation.invoice?.invoice_code || 'Created'}</div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={() => navigate('/queue')} className="btn-primary">Track Live Queue</button>
            <button onClick={() => navigate('/portal')} className="btn-secondary">Back to Patient Home</button>
          </div>
        </div>
      ) : (
        <div className="surface-card p-5 sm:p-7 space-y-6">
          {/* Doctor Summary Card */}
          <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-[#FAFDFC] flex items-center gap-4">
            <DoctorAvatar doctor={doctor} size="lg" shape="rounded" className="w-24 h-24" />
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg font-bold text-[#101623] truncate">{doctor.full_name}</h2>
              <p className="text-xs text-slate-400 font-medium">{doctor.specialty}</p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F3F1] text-[#199A8E] text-xs font-semibold">
                <Star className="w-3 h-3 fill-[#199A8E]" /> {vis.rating}
              </span>
              <div className="text-xs text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {vis.distance}
              </div>
            </div>
          </div>

          {/* Date Row */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[#101623]">Date</h3>
              <button
                onClick={() => navigate(`/doctors/${doctor.id}`, { state: { doctor } })}
                className="text-xs font-medium text-slate-400 hover:text-[#199A8E]"
              >
                Change
              </button>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold text-slate-700">
                {slotDateLabel} <span className="text-slate-300 mx-1">|</span> {slotTimeLabel}
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Reason Row */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-[#101623]">Reason</h3>
              <button
                onClick={() => setEditingReason((v) => !v)}
                className="text-xs font-medium text-slate-400 hover:text-[#199A8E]"
              >
                {editingReason ? 'Done' : 'Change'}
              </button>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center shrink-0">
                <FileEdit className="w-5 h-5" />
              </div>
              {editingReason ? (
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-light flex-1"
                  placeholder="Describe your symptoms or reason for visit..."
                />
              ) : (
                <div className="text-sm font-semibold text-slate-800">{reason}</div>
              )}
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Payment Detail Breakdown (Matches Image 6) */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#101623]">Payment Detail</h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Consultation</span>
                <span className="text-slate-800 font-medium tabular-nums">{formatCurrency(consultationFee)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Admin Fee</span>
                <span className="text-slate-800 font-medium tabular-nums">{formatCurrency(adminFee)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Additional Discount</span>
                <span className="text-slate-800 font-medium">{discount > 0 ? `-${formatCurrency(discount)}` : '—'}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-100">
                <span className="text-[#101623]">Total</span>
                <span className="text-[#199A8E] tabular-nums">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Payment Method Row */}
          <div>
            <h3 className="text-sm font-bold text-[#101623] mb-3">Payment Method</h3>
            <button
              onClick={() => setMethodModal(true)}
              className="w-full p-4 rounded-2xl border border-slate-200 flex items-center justify-between hover:border-[#199A8E]/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className={`text-base tracking-wide ${activeMethod.badgeColor}`}>
                  {activeMethod.label}
                </span>
                <span className="text-xs text-slate-400 hidden sm:inline">· {activeMethod.sub}</span>
              </div>
              <span className="text-xs font-medium text-slate-400">Change</span>
            </button>
          </div>

          {/* Sticky Footer Action (Total + Booking Pill Button) */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">Total</div>
              <div className="text-2xl font-bold text-[#101623] tabular-nums">{formatCurrency(total)}</div>
            </div>
            <button
              disabled={submitting}
              onClick={handleConfirmBooking}
              className="px-10 h-14 rounded-full bg-[#199A8E] text-white font-semibold text-base hover:bg-[#148277] transition-all shadow-float disabled:opacity-50"
            >
              {submitting ? 'Confirming...' : paymentMethod === 'cash' ? 'Booking' : 'Confirm & Pay'}
            </button>
          </div>
        </div>
      )}

      {/* Select Payment Method Modal */}
      <Modal
        open={methodModal}
        onClose={() => setMethodModal(false)}
        title="Choose Payment Method"
        size="sm"
      >
        <div className="space-y-2.5">
          {PAYMENT_METHODS.map((m) => {
            const Icon = m.icon;
            const selected = m.id === paymentMethod;
            return (
              <button
                key={m.id}
                onClick={() => {
                  setPaymentMethod(m.id);
                  setMethodModal(false);
                }}
                className={`w-full p-4 rounded-2xl border flex items-center gap-3 text-left transition-all ${
                  selected
                    ? 'bg-[#EEF8F6] border-[#199A8E]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#199A8E]">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className={`text-sm ${m.badgeColor}`}>{m.label}</div>
                  <div className="text-xs text-slate-500">{m.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
