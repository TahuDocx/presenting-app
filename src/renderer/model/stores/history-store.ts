/**
 * renderer/model/stores/history-store -- Bounded command-pattern Undo/Redo stack (M33 foundation, pulled forward for M9/M23).
 * Layer: renderer/model/stores  Rank: 3  (imports zustand only; NEVER imports sibling stores)
 * Invariant: Bounded to DEFAULT_MAX_HISTORY entries; pushing a new command clears redo; re-entrant pushes during undo/redo are ignored.
 */
import { create } from 'zustand';

export const DEFAULT_MAX_HISTORY = 100;

export interface HistoryCommand {
  id: string;
  label: string;
  scope?: string;
  undo: () => void | Promise<void>;
  redo: () => void | Promise<void>;
}

export interface HistoryStoreState {
  past: HistoryCommand[];
  future: HistoryCommand[];
  maxEntries: number;
  isApplying: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  push: (command: HistoryCommand) => void;
  undo: () => Promise<boolean>;
  redo: () => Promise<boolean>;
  clearScope: (scope: string) => void;
  clear: () => void;
  reset: () => void;
}

function deriveFlags(past: readonly HistoryCommand[], future: readonly HistoryCommand[]) {
  return {
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoLabel: past.length > 0 ? past[past.length - 1].label : null,
    redoLabel: future.length > 0 ? future[future.length - 1].label : null
  };
}

/**
 * Shared Undo/Redo command store consumed by EditMode (M9), Rich Slide Editor (M23),
 * Quick Edit / Arrangements (M11), and Service Playlists (M33).
 */
export const useHistoryStore = create<HistoryStoreState>((set, get) => ({
  past: [],
  future: [],
  maxEntries: DEFAULT_MAX_HISTORY,
  isApplying: false,
  canUndo: false,
  canRedo: false,
  undoLabel: null,
  redoLabel: null,

  push: (command) => {
    const state = get();
    if (state.isApplying) {
      return;
    }
    const next_past = [...state.past, command];
    if (next_past.length > state.maxEntries) {
      next_past.splice(0, next_past.length - state.maxEntries);
    }
    const next_future: HistoryCommand[] = [];
    set({
      past: next_past,
      future: next_future,
      ...deriveFlags(next_past, next_future)
    });
  },

  undo: async () => {
    const state = get();
    if (state.isApplying || state.past.length === 0) {
      return false;
    }
    const command = state.past[state.past.length - 1];
    const next_past = state.past.slice(0, -1);
    const next_future = [...state.future, command];

    set({ isApplying: true });
    try {
      await command.undo();
      set({
        past: next_past,
        future: next_future,
        ...deriveFlags(next_past, next_future)
      });
      return true;
    } finally {
      set({ isApplying: false });
    }
  },

  redo: async () => {
    const state = get();
    if (state.isApplying || state.future.length === 0) {
      return false;
    }
    const command = state.future[state.future.length - 1];
    const next_future = state.future.slice(0, -1);
    const next_past = [...state.past, command];

    set({ isApplying: true });
    try {
      await command.redo();
      set({
        past: next_past,
        future: next_future,
        ...deriveFlags(next_past, next_future)
      });
      return true;
    } finally {
      set({ isApplying: false });
    }
  },

  clearScope: (scope) => {
    const state = get();
    const next_past = state.past.filter((cmd) => cmd.scope !== scope);
    const next_future = state.future.filter((cmd) => cmd.scope !== scope);
    set({
      past: next_past,
      future: next_future,
      ...deriveFlags(next_past, next_future)
    });
  },

  clear: () => {
    set({
      past: [],
      future: [],
      canUndo: false,
      canRedo: false,
      undoLabel: null,
      redoLabel: null
    });
  },

  reset: () => {
    set({
      past: [],
      future: [],
      maxEntries: DEFAULT_MAX_HISTORY,
      isApplying: false,
      canUndo: false,
      canRedo: false,
      undoLabel: null,
      redoLabel: null
    });
  }
}));
