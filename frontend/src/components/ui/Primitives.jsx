import { X } from 'lucide-react';
import { humanizeStatus, statusTone } from '../../lib/format';

const TONE_CLASSES = {
  emerald: 'bg-[#E8F3F1] text-[#116961] border-[#C4E4DF]',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function Badge({ children, tone, status, className = '' }) {
  const resolvedTone = tone || statusTone(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${TONE_CLASSES[resolvedTone] || TONE_CLASSES.neutral} ${className}`}
    >
      {children || humanizeStatus(status)}
    </span>
  );
}

export function StatCard({ label, value, sub, icon: Icon, accent = 'neutral' }) {
  const iconBg =
    accent === 'emerald'
      ? 'bg-[#E8F3F1] text-[#199A8E]'
      : accent === 'amber'
      ? 'bg-amber-50 text-amber-600'
      : accent === 'rose'
      ? 'bg-rose-50 text-rose-600'
      : accent === 'sky'
      ? 'bg-sky-50 text-sky-600'
      : 'bg-slate-100 text-slate-600';

  return (
    <div className="surface-card p-5 flex flex-col gap-2.5 hover:border-[#C4E4DF] transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
          {label}
        </span>
        {Icon && (
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && (
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#199A8E] mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, size = 'lg' }) {
  if (!open) return null;
  const maxW = size === 'sm' ? 'max-w-md' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div
        className={`w-full ${maxW} max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-slate-200 rounded-2xl bg-slate-50/60">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#E8F3F1] text-[#199A8E] flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, required, hint, children }) {
  return (
    <label className="block">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-semibold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </span>
        {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-500">
      <div className="w-5 h-5 border-2 border-[#C4E4DF] border-t-[#199A8E] rounded-full animate-spin" />
      <span>{label}</span>
    </div>
  );
}
