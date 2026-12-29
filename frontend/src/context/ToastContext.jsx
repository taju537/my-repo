import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message, type = 'info') => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => remove(id), 5500);
    },
    [remove]
  );

  return (
    <ToastContext.Provider
      value={{
        notify,
        success: (m) => notify(m, 'success'),
        error: (m) => notify(m, 'error'),
        info: (m) => notify(m, 'info'),
      }}
    >
      {children}
      <div className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border text-sm shadow-lg backdrop-blur-md ${
              t.type === 'success'
                ? 'bg-white/95 border-emerald-200 text-emerald-900'
                : t.type === 'error'
                ? 'bg-white/95 border-rose-200 text-rose-900'
                : 'bg-white/95 border-slate-200 text-slate-800'
              }`}
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#199A8E] shrink-0 mt-0.5" />}
            {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button onClick={() => remove(t.id)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
