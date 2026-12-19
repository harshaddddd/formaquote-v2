// src/store/toastStore.js
import { create } from 'zustand';

let nextToastId = 1;
const timers = new Map();

export const useToastStore = create((set, get) => ({
  toasts: [],
  push: ({ message, variant = 'neutral', actionLabel, onAction, duration = 4500 }) => {
    const id = 'toast-' + nextToastId++;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, message, variant, actionLabel, onAction }],
    }));
    if (duration > 0) {
      const t = setTimeout(() => {
        timers.delete(id);
        get().dismiss(id);
      }, duration);
      timers.set(id, t);
    }
    return id;
  },
  dismiss: (id) => {
    const t = timers.get(id);
    if (t) {
      clearTimeout(t);
      timers.delete(id);
    }
    set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
  },
  clear: () => {
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    set({ toasts: [] });
  },
}));

export const toast = {
  show: (opts) => useToastStore.getState().push(typeof opts === 'string' ? { message: opts } : opts),
  success: (message, extra = {}) => useToastStore.getState().push({ message, variant: 'success', ...extra }),
  error: (message, extra = {}) => useToastStore.getState().push({ message, variant: 'danger', ...extra }),
  warning: (message, extra = {}) => useToastStore.getState().push({ message, variant: 'warning', ...extra }),
  info: (message, extra = {}) => useToastStore.getState().push({ message, variant: 'info', ...extra }),
};
