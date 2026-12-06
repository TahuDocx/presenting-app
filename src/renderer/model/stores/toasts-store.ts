/**
 * renderer/model/stores/toasts-store -- Non-blocking toast queue and bounded operator error log store.
 * Layer: renderer/model/stores  Rank: 3  (imports shared/* and model/data/* only; NEVER sibling stores)
 * Invariant: reportError never throws; active toasts cap at 5 and errorLog caps at 100 entries.
 */
import { create } from 'zustand';
import type { PresenterBridge } from '../../../shared/ipc';
import type { ToastItem } from '../../../shared/types';
import { formatAppError } from '../data/errors';

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  title: string;
  detail?: string;
}

export interface ToastsStoreState {
  toasts: ToastItem[];
  errorLog: ErrorLogEntry[];
  pushToast: (input: Omit<ToastItem, 'id'>) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  reportError: (err: unknown, fallback_title?: string) => string;
  reset: () => void;
}

const MAX_VISIBLE_TOASTS = 5;
const MAX_ERROR_LOG_ENTRIES = 100;

let next_sequence_id = 0;

function createUniqueId(prefix: string): string {
  next_sequence_id += 1;
  return `${prefix}-${next_sequence_id}`;
}

function getPresenterBridge(): PresenterBridge | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { presenter?: PresenterBridge }).presenter;
}

/**
 * Zustand store managing transient non-blocking toasts and the bounded error log.
 * Side effect: `reportError` forwards formatted errors to `window.presenter.logError` over preload IPC.
 */
export const useToastsStore = create<ToastsStoreState>((set, get) => ({
  toasts: [],
  errorLog: [],

  pushToast: (input) => {
    const id = createUniqueId('toast');
    const next_toast: ToastItem = { id, ...input };
    set((state) => ({
      toasts: [...state.toasts, next_toast].slice(-MAX_VISIBLE_TOASTS)
    }));
    return id;
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id)
    }));
  },

  clearToasts: () => {
    set({ toasts: [] });
  },

  reportError: (err, fallback_title = 'Operation failed') => {
    const { title, detail } = formatAppError(err, fallback_title);
    const toast_id = get().pushToast({ tone: 'error', title, detail });
    const log_entry: ErrorLogEntry = {
      id: createUniqueId('err'),
      timestamp: new Date().toISOString(),
      title,
      detail
    };

    set((state) => ({
      errorLog: [...state.errorLog, log_entry].slice(-MAX_ERROR_LOG_ENTRIES)
    }));

    // Error reporting must stay non-blocking even if preload IPC is missing or rejects.
    try {
      const maybe_promise = getPresenterBridge()?.logError(title, detail);
      void Promise.resolve(maybe_promise).catch(() => undefined);
    } catch {
      // Swallow bridge errors so error reporting never cascades.
    }

    return toast_id;
  },

  reset: () => {
    set({ toasts: [], errorLog: [] });
  }
}));
