// src/ui/Toast.jsx
import React from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { useToastStore } from '../store/toastStore.js';

const ACCENT = {
  neutral: 'border-border',
  success: 'border-l-4 border-l-success border-border',
  warning: 'border-l-4 border-l-warning border-border',
  danger: 'border-l-4 border-l-danger border-border',
  info: 'border-l-4 border-l-info border-border',
};

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={clsx(
            'pointer-events-auto bg-surface border rounded-card shadow-lg px-4 py-3 flex items-center justify-between gap-3',
            ACCENT[t.variant] || ACCENT.neutral
          )}
        >
          <span className="text-[14px] text-ink leading-snug">{t.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {t.actionLabel && t.onAction && (
              <button
                type="button"
                onClick={() => {
                  t.onAction();
                  dismiss(t.id);
                }}
                className="px-2.5 py-1.5 text-[13px] font-semibold text-brand hover:bg-brand-soft rounded-[8px] transition-colors duration-150 cursor-pointer"
              >
                {t.actionLabel}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
              className="w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-muted hover:text-ink hover:bg-canvas transition-colors duration-150 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default ToastViewport;
