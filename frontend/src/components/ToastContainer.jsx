import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../hooks/useToast';

const ICON_MAP = {
  success: <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />,
  error: <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />,
  info: <Info className="h-4 w-4 text-indigo-400 shrink-0" />,
};

const BORDER_MAP = {
  success: 'border-emerald-500/25 bg-[#101614]/95',
  error: 'border-rose-500/25 bg-[#181012]/95',
  info: 'border-indigo-500/25 bg-[#11131C]/95',
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-md transition-all duration-200 ${
            BORDER_MAP[toast.type] || BORDER_MAP.info
          }`}
        >
          <div className="mt-0.5">{ICON_MAP[toast.type] || ICON_MAP.info}</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-zinc-100 leading-snug">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-zinc-400 break-words">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            className="text-zinc-500 hover:text-zinc-200 transition-colors p-0.5 rounded"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
