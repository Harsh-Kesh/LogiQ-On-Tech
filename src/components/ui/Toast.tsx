'use client';

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastProps {
  message: string;
  type?: ToastType;
  onClose?: () => void;
}

/**
 * One floating notice, pinned bottom-right so it is seen wherever the page is scrolled.
 * Success and info notices close themselves after 6 seconds; errors and warnings stay
 * until dismissed so they can be read.
 */
export function Toast({ message, type = 'info', onClose }: ToastProps) {
  // Ref, so a parent re-render (new inline onClose) doesn't restart the timer.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canClose = Boolean(onClose);
  useEffect(() => {
    if (!canClose || type === 'error' || type === 'warning') return;
    const t = setTimeout(() => closeRef.current?.(), 6000);
    return () => clearTimeout(t);
  }, [message, type, canClose]);

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      className={`fixed bottom-5 right-5 z-[100] flex w-[calc(100%-2.5rem)] max-w-md items-start justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xl ${
        type === 'success'
          ? 'border-emerald-200'
          : type === 'error'
          ? 'border-rose-200'
          : type === 'warning'
          ? 'border-amber-200'
          : 'border-brand-200'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {type === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />}
        {type === 'error' && <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />}
        {type === 'warning' && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />}
        {type === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />}
        <span className="text-sm font-medium leading-6 text-slate-900">{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} aria-label="Dismiss notification" className="-m-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

interface ToastContextType {
  toast: (title: string, message?: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((title: string, message?: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, title, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toast, removeToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] space-y-3 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto p-4 rounded-2xl shadow-2xl border flex items-start gap-3 transition-all ${
              t.type === 'success'
                ? 'bg-white border-emerald-200 text-slate-900'
                : t.type === 'error'
                ? 'bg-white border-rose-200 text-slate-900'
                : t.type === 'warning'
                ? 'bg-white border-amber-200 text-slate-900'
                : 'bg-white text-slate-900'
            }`}
            style={t.type === 'info' ? { borderColor: '#DCC2FC' } : undefined}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
              {t.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-600" />}
              {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-600" />}
              {t.type === 'info' && <Info className="w-5 h-5" style={{ color: '#6B0DD6' }} />}
            </div>
            <div className="flex-1 min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              {t.message && <p className="text-xs text-slate-600 leading-normal">{t.message}</p>}
            </div>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => removeToast(t.id)}
              className="text-slate-400 hover:text-slate-900 p-1 rounded-lg transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
