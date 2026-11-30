import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);
const AUTO_HIDE_MS = 5000;

function Toast({ toast, onDismiss }) {
  const isError = toast.variant === 'error';

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-md',
        isError ? 'border-red-200 bg-red-50 text-red-900' : 'border-green-200 bg-green-50 text-green-900'
      )}
    >
      {isError ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
      <span className="min-w-0 flex-1 whitespace-pre-wrap">{toast.message}</span>
      <button type="button" aria-label="Tutup notifikasi" className="rounded-sm p-0.5 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onDismiss(toast.id)}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback((message, variant) => {
    const text = String(message ?? '').trim();
    if (!text) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((current) => [...current, { id, message: text, variant }]);
  }, []);

  const showSuccess = useCallback((message) => push(message, 'success'), [push]);
  const showError = useCallback((message) => push(message, 'error'), [push]);

  return (
    <ToastContext.Provider value={{ showSuccess, showError }}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((toast) => <Toast key={toast.id} toast={toast} onDismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context) return context;
  return { showSuccess: () => {}, showError: () => {} };
}

export function useToastedState(kind = 'error') {
  const [message, setMessage] = useState('');
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    if (!message) return;
    if (kind === 'success') showSuccess(message);
    else showError(message);
    setMessage('');
  }, [message, kind, showSuccess, showError]);

  return [message, setMessage];
}
