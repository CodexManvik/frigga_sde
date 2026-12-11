import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { toSentence } from '../lib/errors.js';

const ToastContext = createContext(null);

const SUCCESS_MS = 5000;

// Toasts report API outcomes. Errors stay until dismissed; successes fade
// after 5 seconds. Each toast has an icon and a word, not just a colour.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind, text) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, kind, text }]);
      if (kind === 'success') setTimeout(() => dismiss(id), SUCCESS_MS);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (text) => push('success', text),
      // Accepts an Error (ApiError or not) or a plain sentence.
      error: (errOrText) =>
        push('error', typeof errOrText === 'string' ? errOrText : toSentence(errOrText)),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.kind}`}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            <span className="toast__icon" aria-hidden="true">
              {toast.kind === 'error' ? '!' : '✓'}
            </span>
            <p className="toast__text">
              <strong>{toast.kind === 'error' ? 'Problem: ' : 'Done: '}</strong>
              {toast.text}
            </p>
            <button
              type="button"
              className="toast__close"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
