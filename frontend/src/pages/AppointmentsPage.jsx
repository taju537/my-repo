import { useEffect, useState } from 'react';
import { CalendarPlus, AlertTriangle, Clock, CheckCircle2, RefreshCw, XCircle, Stethoscope } from 'lucide-react';
import { api } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Field, Modal, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatCurrency, formatDate, formatTime, todayISO } from '../lib/format';

export default function AppointmentsPage() {
  const { selectedBranchId } = useBranch();
  const { user } = useAuth();
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [loading, setLoading] = useState(true);

  const [bookOpen, setBookOpen] = useState(false);
  const [slots, setSlots] = useState([]);
  const [booking, setBooking] = useState({
    patient_id: user?.patient_id || '',
    doctor_id: '',
    slot_date: todayISO(),
    slot_time: '',
    visit_type: 'consultation',
    reason: '',
    auto_check_in: false,
  });

  const [blockOpen, setBlockOpen] = useState(false);
  const [blockDoc, setBlockDoc] = useState(null);
  const [blockForm, setBlockForm] = useState({ block_date: todayISO(), start_time: '10:00', end_time: '16:00', reason: '' });

  const [reschedOpen, setReschedOpen] = useState(false);
  const [reschedAppt, setReschedAppt] = useState(null);
  const [reschedSlots, setReschedSlots] = useState([]);
  const [reschedForm, setReschedForm] = useState({ slot_date: todayISO(), slot_time: '', reason: '' });

  const isStaff = user && user.role !== 'patient';

  async function loadAll() {
    setLoading(true);
    try {
      const [docRes, apptRes] = await Promise.all([
        api('/doctors', { params: { branch_id: selectedBranchId || undefined } }),
        api('/appointments', { params: { branch_id: selectedBranchId || undefined, date: dateFilter || undefined } }),
      ]);
      setDoctors(docRes.doctors || []);
      setAppointments(apptRes.appointments || []);
      if (isStaff) {
        const patRes = await api('/patients');
        setPatients(patRes.patients || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, [selectedBranchId, dateFilter]);

  useEffect(() => {
    if (!booking.doctor_id || !booking.slot_date) { setSlots([]); return; }
    api(`/doctors/${booking.doctor_id}/slots`, { params: { date: booking.slot_date } })
      .then((res) => setSlots(res.slots || []))
      .catch(() => setSlots([]));
  }, [booking.doctor_id, booking.slot_date]);

  useEffect(() => {
    if (!reschedAppt?.doctor_id || !reschedForm.slot_date) return;
    api(`/doctors/${reschedAppt.doctor_id}/slots`, { params: { date: reschedForm.slot_date } })
      .then((res) => setReschedSlots(res.slots || []))
      .catch(() => setReschedSlots([]));
  }, [reschedAppt, reschedForm.slot_date]);

  async function handleBook(e) {
    e.preventDefault();
    if (!booking.slot_time) return toast.error('Please select an available time slot');
    try {
      const res = await api('/appointments', {
        method: 'POST',
        body: { ...booking, patient_id: user.role === 'patient' ? user.patient_id : booking.patient_id },
      });
      toast.success(`Booked ${res.appointment.appointment_code} — Serial #${res.appointment.serial_number}`);
      setBookOpen(false);
      setBooking((b) => ({ ...b, slot_time: '', reason: '' }));
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCheckIn(id) {
    try {
      const res = await api(`/appointments/${id}/check-in`, { method: 'POST' });
      toast.success(`Checked in — Serial #${res.queue_entry.serial_number} added to live queue`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCancel(id) {
    try {
      await api(`/appointments/${id}/cancel`, { method: 'PATCH', body: { reason: 'Cancelled via schedule manager' } });
      toast.info('Appointment cancelled and slot released');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleEmergencyBlock(e) {
    e.preventDefault();
    try {
      const res = await api(`/doctors/${blockDoc.id}/emergency-block`, { method: 'POST', body: blockForm });
      toast.success(`Schedule blocked. ${res.affected_count} affected patient(s) flagged & notified automatically.`);
      setBlockOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleReschedule(e) {
    e.preventDefault();
    try {
      const res = await api(`/appointments/${reschedAppt.id}/reschedule`, { method: 'POST', body: reschedForm });
      toast.success(`Rescheduled to ${res.appointment.appointment_code} at ${formatTime(res.appointment.slot_time)}`);
      setReschedOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Scheduling & Availability"
        title="Appointments"
        description="Conflict-free slot booking backed by PostgreSQL unique constraints, plus emergency schedule change notifications."
        actions={
          <button
            onClick={() => {
              setBooking((b) => ({
                ...b,
                doctor_id: doctors[0]?.id || '',
                patient_id: user?.role === 'patient' ? user.patient_id : patients[0]?.id || '',
                slot_date: dateFilter || todayISO(),
              }));
              setBookOpen(true);
            }}
            className="btn-primary"
          >
            <CalendarPlus className="w-4 h-4" /> Book Appointment
          </button>
        }
      />

      <div className="mb-7">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
          <Stethoscope className="w-3.5 h-3.5" /> Doctor Availability Status
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctors.map((d) => (
            <div key={d.id} className="surface-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{d.full_name}</h3>
                  <p className="text-xs text-slate-500">{d.specialty} · Room {d.room_number}</p>
                </div>
                <Badge status={d.availability_status} />
              </div>

              {d.unavailable_reason && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                  <span>{d.unavailable_reason}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span>{d.branch_code} · {formatCurrency(d.consultation_fee)}</span>
                <span className="font-mono text-slate-600">{d.waiting_count} waiting</span>
              </div>

              {isStaff && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      setBooking((b) => ({ ...b, doctor_id: d.id, patient_id: patients[0]?.id || '', slot_date: dateFilter || todayISO() }));
                      setBookOpen(true);
                    }}
                    className="btn-secondary flex-1 text-xs py-1.5"
                  >
                    Book Slot
                  </button>
                  <button
                    onClick={() => {
                      setBlockDoc(d);
                      setBlockForm({ block_date: dateFilter || todayISO(), start_time: '10:00', end_time: '17:00', reason: '' });
                      setBlockOpen(true);
                    }}
                    className="btn-danger text-xs py-1.5"
                  >
                    Emergency Change
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="surface-card p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">Date Filter</span>
          <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="input-dark w-auto py-1.5 text-xs" />
          {dateFilter && <button onClick={() => setDateFilter('')} className="text-xs text-slate-500 hover:text-slate-900">Show All</button>}
        </div>
        <div className="text-xs text-slate-500">{appointments.length} appointment(s)</div>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <Spinner label="Loading schedule..." />
        ) : appointments.length === 0 ? (
          <EmptyState icon={Clock} title="No appointments on this date" description="Select another date or book a new conflict-free slot." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Code / Serial</th>
                  <th className="px-5 py-3.5">Patient</th>
                  <th className="px-5 py-3.5">Doctor & Branch</th>
                  <th className="px-5 py-3.5">Date & Slot</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-mono text-xs text-[#199A8E]">{a.appointment_code}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Serial #{a.serial_number}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">{a.patient_name}</div>
                      <div className="text-xs text-slate-500">{a.patient_phone}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-slate-700">{a.doctor_name}</div>
                      <div className="text-xs text-slate-500">{a.specialty} · {a.branch_code}</div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(a.slot_date)} · <span className="font-mono text-slate-900">{formatTime(a.slot_time)}</span>
                    </td>
                    <td className="px-5 py-4"><Badge status={a.status} /></td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {isStaff && a.status === 'confirmed' && (
                          <button onClick={() => handleCheckIn(a.id)} className="text-xs text-[#199A8E] hover:text-[#116961] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Check In
                          </button>
                        )}
                        {['confirmed', 'reschedule_required'].includes(a.status) && (
                          <button
                            onClick={() => { setReschedAppt(a); setReschedForm({ slot_date: todayISO(), slot_time: '', reason: 'Priority reschedule' }); setReschedOpen(true); }}
                            className="text-xs text-sky-600 hover:text-sky-700 inline-flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Reschedule
                          </button>
                        )}
                        {['confirmed', 'checked_in', 'reschedule_required'].includes(a.status) && (
                          <button onClick={() => handleCancel(a.id)} className="text-xs text-rose-600 hover:text-rose-700 inline-flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book Appointment" subtitle="Booked & emergency-blocked slots are locked in real time to prevent double booking.">
        <form onSubmit={handleBook} className="space-y-4">
          {isStaff && (
            <Field label="Select Patient (Unified ID)" required>
              <select className="input-dark" required value={booking.patient_id} onChange={(e) => setBooking({ ...booking, patient_id: e.target.value })}>
                <option value="">Choose patient...</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_code}) — {p.phone}</option>)}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Doctor" required>
              <select className="input-dark" required value={booking.doctor_id} onChange={(e) => setBooking({ ...booking, doctor_id: e.target.value, slot_time: '' })}>
                <option value="">Choose doctor...</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} — {d.specialty} ({d.branch_code})</option>)}
              </select>
            </Field>
            <Field label="Date" required>
              <input type="date" className="input-dark" required value={booking.slot_date} onChange={(e) => setBooking({ ...booking, slot_date: e.target.value, slot_time: '' })} />
            </Field>
          </div>
          <Field label="Available Time Slots" required hint="Green = open · Red = booked/blocked">
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
              {slots.length === 0 ? (
                <div className="col-span-full text-xs text-slate-500 py-4 text-center">Select a doctor and date to load slots.</div>
              ) : (
                slots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setBooking({ ...booking, slot_time: s.time })}
                    className={`py-2 text-xs font-mono rounded-lg border transition-colors ${
                      booking.slot_time === s.time
                        ? 'bg-[#199A8E] text-white border-[#199A8E] font-semibold'
                        : s.available
                        ? 'bg-white border-slate-200 text-[#116961] hover:border-emerald-500/60'
                        : 'bg-[#F8FAFC] border-slate-100 text-slate-400 line-through cursor-not-allowed'
                    }`}
                  >
                    {s.time}
                  </button>
                ))
              )}
            </div>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Visit Type">
              <select className="input-dark" value={booking.visit_type} onChange={(e) => setBooking({ ...booking, visit_type: e.target.value })}>
                <option value="consultation">New Consultation</option>
                <option value="follow_up">Follow-up Visit</option>
                <option value="report_review">Report Review</option>
              </select>
            </Field>
            <Field label="Reason / Symptoms"><input className="input-dark" value={booking.reason} onChange={(e) => setBooking({ ...booking, reason: e.target.value })} placeholder="Optional brief note" /></Field>
          </div>
          {isStaff && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={booking.auto_check_in} onChange={(e) => setBooking({ ...booking, auto_check_in: e.target.checked })} className="accent-emerald-500" />
              Check in immediately to live serial queue (walk-in)
            </label>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setBookOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Confirm Appointment</button>
          </div>
        </form>
      </Modal>

      <Modal open={blockOpen} onClose={() => setBlockOpen(false)} title={`Emergency Schedule Change — ${blockDoc?.full_name || ''}`} subtitle="Automatically flags all affected appointments and dispatches patient alerts.">
        <form onSubmit={handleEmergencyBlock} className="space-y-4">
          <Field label="Block Date" required><input type="date" className="input-dark" required value={blockForm.block_date} onChange={(e) => setBlockForm({ ...blockForm, block_date: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="From Time"><input type="time" className="input-dark" value={blockForm.start_time} onChange={(e) => setBlockForm({ ...blockForm, start_time: e.target.value })} /></Field>
            <Field label="To Time"><input type="time" className="input-dark" value={blockForm.end_time} onChange={(e) => setBlockForm({ ...blockForm, end_time: e.target.value })} /></Field>
          </div>
          <Field label="Reason (sent to affected patients)" required>
            <textarea className="input-dark min-h-[80px]" required placeholder="e.g. Doctor attending emergency surgical procedure" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setBlockOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger bg-rose-600 text-white border-rose-600 hover:bg-rose-700">Block Schedule & Notify Patients</button>
          </div>
        </form>
      </Modal>

      <Modal open={reschedOpen} onClose={() => setReschedOpen(false)} title={`Reschedule ${reschedAppt?.appointment_code || ''}`} subtitle={reschedAppt ? `${reschedAppt.patient_name} with ${reschedAppt.doctor_name}` : ''}>
        <form onSubmit={handleReschedule} className="space-y-4">
          <Field label="New Date" required><input type="date" className="input-dark" required value={reschedForm.slot_date} onChange={(e) => setReschedForm({ ...reschedForm, slot_date: e.target.value, slot_time: '' })} /></Field>
          <Field label="Choose Open Slot" required>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
              {reschedSlots.map((s) => (
                <button
                  key={s.time}
                  type="button"
                  disabled={!s.available}
                  onClick={() => setReschedForm({ ...reschedForm, slot_time: s.time })}
                  className={`py-2 text-xs font-mono rounded-lg border ${
                    reschedForm.slot_time === s.time
                      ? 'bg-[#199A8E] text-white border-[#199A8E] font-semibold'
                      : s.available
                      ? 'bg-white border-slate-200 text-[#116961]'
                      : 'bg-[#F8FAFC] border-slate-100 text-slate-400 line-through cursor-not-allowed'
                  }`}
                >
                  {s.time}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Reason"><input className="input-dark" value={reschedForm.reason} onChange={(e) => setReschedForm({ ...reschedForm, reason: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setReschedOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Confirm New Slot</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

