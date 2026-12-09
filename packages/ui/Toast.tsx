import React, { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const toastLayer = (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-20 sm:bottom-5 right-4 left-4 sm:left-auto z-[90] flex flex-col gap-2 sm:w-96"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'pointer-events-auto animate-toast-in flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg',
            toast.tone === 'error'
              ? 'border-red-200'
              : toast.tone === 'success'
              ? 'border-emerald-200'
              : 'border-slate-200'
          )}
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 text-red-600" />
            ) : (
              <Info className="h-4 w-4 text-[#1E3A5F]" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                {toast.description}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dismiss(toast.id)}
            aria-label="Dismiss notification"
            className="-mr-1.5 -mt-1 min-h-[32px] px-1.5"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {typeof document !== 'undefined' ? createPortal(toastLayer, document.body) : toastLayer}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
