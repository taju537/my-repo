export function formatCurrency(value) {
  const num = Number(value || 0);
  return `৳${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(value) {
  if (!value) return '—';
  return String(value).slice(0, 5);
}

export function humanizeStatus(status) {
  if (!status) return '—';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function statusTone(status) {
  switch (status) {
    case 'available':
    case 'approved':
    case 'delivered':
    case 'paid':
    case 'completed':
      return 'emerald';
    case 'in_consultation':
    case 'in_lab':
    case 'sample_collected':
    case 'checked_in':
    case 'called':
    case 'confirmed':
      return 'sky';
    case 'waiting':
    case 'under_review':
    case 'ordered':
    case 'partial':
    case 'on_hold':
    case 'on_leave':
      return 'amber';
    case 'emergency_unavailable':
    case 'reschedule_required':
    case 'cancelled':
    case 'unpaid':
    case 'refunded':
    case 'no_show':
    case 'stat':
      return 'rose';
    default:
      return 'neutral';
  }
}

export const ROLE_LABELS = {
  admin: 'Administrator',
  branch_manager: 'Branch Manager',
  doctor: 'Doctor',
  pathologist: 'Pathologist',
  receptionist: 'Receptionist',
  lab_tech: 'Lab Technician',
  accountant: 'Finance Officer',
  patient: 'Patient',
};

