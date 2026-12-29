import { useEffect, useState } from 'react';
import { Radio, Search, Play, Pause, Check, SkipForward, Clock, RefreshCw } from 'lucide-react';
import { api, apiUrl } from '../lib/api';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, PageHeader, Spinner } from '../components/ui/Primitives';
import { formatTime } from '../lib/format';

export default function QueuePage() {
  const { selectedBranchId } = useBranch();
  const { user } = useAuth();
  const toast = useToast();

  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);

  const [trackCode, setTrackCode] = useState('');
  const [tracked, setTracked] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);

  const canControl = user && ['admin', 'branch_manager', 'doctor', 'receptionist'].includes(user.role);

  async function loadBoard(silent = false) {
    if (!silent) setLoading(true);
    try {
      const res = await api('/queue/board', { params: { branch_id: selectedBranchId || undefined } });
      setQueues(res.queues || []);
    } catch (err) {
      if (!silent) toast.error(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => { loadBoard(); }, [selectedBranchId]);

  useEffect(() => {
    const source = new EventSource(apiUrl('/queue/stream'));
    source.onopen = () => setLiveConnected(true);
    source.onerror = () => setLiveConnected(false);
    source.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (['queue_update', 'doctor_status', 'schedule_change', 'appointment_created'].includes(msg.type)) {
          loadBoard(true);
          if (tracked?.appointment_code) {
            api(`/queue/track/${tracked.appointment_code}`).then((r) => setTracked(r.tracking)).catch(() => { });
          }
        }
      } catch {
        // ignore keepalive
      }
    };
    return () => source.close();
  }, [selectedBranchId, tracked?.appointment_code]);

  async function handleCallNext(doctorId) {
    try {
      const res = await api(`/queue/call-next/${doctorId}`, { method: 'POST' });
      if (res.next) toast.success(`Now serving Serial #${res.next.serial_number}`);
      else toast.info('No more waiting patients in this queue.');
      loadBoard(true);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function updateStatus(entryId, status) {
    try {
      await api(`/queue/${entryId}/status`, { method: 'PATCH', body: { status } });
      toast.success(`Queue updated to ${status.replace('_', ' ')}`);
      loadBoard(true);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleTrack(e) {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackLoading(true);
    try {
      const res = await api(`/queue/track/${encodeURIComponent(trackCode.trim())}`);
      setTracked(res.tracking);
    } catch (err) {
      setTracked(null);
      toast.error(err.message);
    } finally {
      setTrackLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Live Serial Tracking"
        title="Queue Management"
        description="Real-time doctor serial boards powered by Server-Sent Events — patients can monitor their turn remotely and never miss an appointment."
        actions={
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${liveConnected ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-neutral-900 border-neutral-700 text-neutral-400'}`}>
              <Radio className={`w-3.5 h-3.5 ${liveConnected ? 'animate-pulse' : ''}`} />
              {liveConnected ? 'SSE Live Stream' : 'Connecting...'}
            </span>
            <button onClick={() => loadBoard()} className="btn-secondary py-1.5 text-xs"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
          </div>
        }
      />

      <div className="surface-elevated p-5 mb-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Remote Patient Serial Lookup</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Enter your appointment code (e.g. <span className="font-mono text-neutral-200">APT-2026-5003</span>) to check live serial position and estimated wait time.
            </p>
          </div>
          <form onSubmit={handleTrack} className="flex gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={trackCode} onChange={(e) => setTrackCode(e.target.value)} placeholder="APT-2026-XXXX" className="input-dark pl-9 font-mono text-xs uppercase" />
            </div>
            <button type="submit" disabled={trackLoading} className="btn-primary text-xs">{trackLoading ? 'Checking...' : 'Track'}</button>
          </form>
        </div>

        {tracked && (
          <div className="mt-4 pt-4 border-t border-[#222222] grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-[#080808] border border-[#1f1f1f] rounded-lg p-3"><div className="text-[11px] text-neutral-500 uppercase">Your Serial</div><div className="text-2xl font-semibold font-mono text-white mt-0.5">#{tracked.serial_number}</div></div>
            <div className="bg-[#080808] border border-emerald-500/30 rounded-lg p-3"><div className="text-[11px] text-emerald-400 uppercase">Now Serving</div><div className="text-2xl font-semibold font-mono text-emerald-400 mt-0.5">{tracked.current_serial ? `#${tracked.current_serial}` : '—'}</div></div>
            <div className="bg-[#080808] border border-[#1f1f1f] rounded-lg p-3"><div className="text-[11px] text-neutral-500 uppercase">Ahead of You</div><div className="text-2xl font-semibold font-mono text-amber-400 mt-0.5">{tracked.patients_ahead}</div></div>
            <div className="bg-[#080808] border border-[#1f1f1f] rounded-lg p-3"><div className="text-[11px] text-neutral-500 uppercase">Est. Wait</div><div className="text-2xl font-semibold font-mono text-white mt-0.5">{tracked.estimated_wait_minutes}m</div></div>
            <div className="bg-[#080808] border border-[#1f1f1f] rounded-lg p-3 col-span-2 sm:col-span-1 flex flex-col justify-center">
              <div className="text-xs font-medium text-white truncate">{tracked.doctor_name}</div>
              <div className="text-[11px] text-neutral-500 truncate">Room {tracked.room_number} · {tracked.patient_display_name}</div>
              <div className="mt-1"><Badge status={tracked.queue_status || tracked.appointment_status} /></div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <Spinner label="Loading live doctor queues..." />
      ) : queues.length === 0 ? (
        <EmptyState icon={Clock} title="No active queues right now" description="Check in a confirmed appointment from the Appointments page to start live serial tracking." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {queues.map((g) => (
            <div key={g.doctor_id} className="surface-card overflow-hidden flex flex-col">
              <div className="p-5 bg-[#090909] border-b border-[#1f1f1f] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-white">{g.doctor_name}</h3>
                    <Badge status={g.availability_status} />
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">{g.specialty} · Room {g.room_number} · {g.branch_code}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500">Now Serving</div>
                    <div className="text-2xl font-mono font-bold text-emerald-400 leading-none mt-1">{g.current_serial ? `#${g.current_serial}` : '—'}</div>
                  </div>
                  {canControl && <button onClick={() => handleCallNext(g.doctor_id)} className="btn-emerald text-xs py-2 px-3"><Play className="w-3.5 h-3.5" /> Call Next</button>}
                </div>
              </div>

              <div className="px-5 py-2.5 bg-[#060606] border-b border-[#181818] flex items-center justify-between text-[11px] text-neutral-400">
                <span>Waiting: <strong className="text-white">{g.waiting_count}</strong></span>
                <span>On Hold: <strong className="text-amber-400">{g.on_hold_count}</strong></span>
                <span>Completed: <strong className="text-emerald-400">{g.completed_count}</strong></span>
                <span>Avg Consult: <strong className="text-neutral-200">{g.avg_consult_minutes}m</strong></span>
              </div>

              <div className="divide-y divide-[#181818]">
                {g.entries.map((entry) => (
                  <div key={entry.id} className={`px-5 py-3.5 flex items-center justify-between gap-3 text-sm ${entry.status === 'in_consultation' ? 'bg-emerald-500/[0.06]' : 'hover:bg-[#101010]'}`}>
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono text-sm font-semibold shrink-0 border ${entry.status === 'in_consultation' ? 'bg-emerald-500 text-black border-emerald-400' : entry.status === 'completed' ? 'bg-[#111111] text-neutral-500 border-[#222222]' : 'bg-[#141414] text-white border-[#2a2a2a]'}`}>
                        #{entry.serial_number}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{user && user.role !== 'patient' ? entry.patient_name : `Token ${entry.appointment_code}`}</div>
                        <div className="text-xs text-neutral-500 flex items-center gap-2 mt-0.5">
                          <span className="font-mono">{entry.appointment_code}</span>
                          <span>· Slot {formatTime(entry.slot_time)}</span>
                          {entry.estimated_wait_minutes > 0 && <span className="text-amber-400">~{entry.estimated_wait_minutes}m wait</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge status={entry.status} />
                      {canControl && ['waiting', 'called'].includes(entry.status) && (
                        <>
                          <button title="Hold (Patient temporarily away)" onClick={() => updateStatus(entry.id, 'on_hold')} className="p-1.5 rounded-md border border-[#262626] text-amber-400 hover:bg-amber-500/10"><Pause className="w-3.5 h-3.5" /></button>
                          <button title="Skip" onClick={() => updateStatus(entry.id, 'skipped')} className="p-1.5 rounded-md border border-[#262626] text-neutral-400 hover:text-white"><SkipForward className="w-3.5 h-3.5" /></button>
                        </>
                      )}
                      {canControl && ['on_hold', 'skipped'].includes(entry.status) && (
                        <button onClick={() => updateStatus(entry.id, 'waiting')} className="text-xs text-sky-400 hover:text-sky-300">Recall</button>
                      )}
                      {canControl && entry.status === 'in_consultation' && (
                        <button onClick={() => updateStatus(entry.id, 'completed')} className="p-1.5 rounded-md border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10" title="Mark Completed"><Check className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

