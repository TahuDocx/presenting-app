/**
 * main/infra/state -- Main-process AppState container, OutputState mirror, and output sink registry.
 * Layer: main/infra  Rank: 4  (imports shared/types, paths; zero electron imports)
 * Invariant: Main holds the single OutputState mirror and fans updates out to live sinks without owning renderer state.
 */
import {
  createInitialOutputState,
  resolveEmptyBackground,
  resolveLogoMedia
} from '../../shared/types';
import type { LibraryLockStatus, OutputState, Settings } from '../../shared/types';
import { AppFailure, createAppError } from './error';
import type { DataPaths } from './paths';

export interface OutputSink {
  id: string;
  isDestroyed: () => boolean;
  send: (state: OutputState) => void;
}

export interface AppState {
  paths: DataPaths;
  settings: Settings;
  outputState: OutputState;
  sinks: Map<string, OutputSink>;
  registeredMediaPaths: Set<string>;
  lockStatus: LibraryLockStatus;
}

/**
 * Create the main-process AppState container with an initialized OutputState mirror and empty sink registry.
 */
export function createAppState(
  paths: DataPaths,
  settings: Settings,
  lock_status: LibraryLockStatus = { state: 'acquired', readOnly: false, stale: false }
): AppState {
  const empty_background = resolveEmptyBackground(
    settings.library.emptyBackground,
    settings.library.logoMedia
  );
  return {
    paths,
    settings,
    outputState: createInitialOutputState(
      settings.library.backgroundPriority,
      empty_background,
      resolveLogoMedia(settings.library.logoMedia),
      settings.library.initialOutput,
      settings.machine.safeAreaPct
    ),
    sinks: new Map<string, OutputSink>(),
    registeredMediaPaths: new Set<string>(),
    lockStatus: lock_status
  };
}

/**
 * Throw `AppFailure('LIBRARY_LOCKED')` when the active library is opened read-only due to another instance's lock.
 */
export function assertLibraryWritable(app_state: AppState): void {
  if (!app_state.lockStatus.readOnly) {
    return;
  }
  const holder = app_state.lockStatus.holder;
  const holder_desc = holder
    ? `Locked by ${holder.user}@${holder.host} (PID ${holder.pid}).`
    : 'Another instance holds library.lock.';
  throw new AppFailure(
    createAppError(
      'LIBRARY_LOCKED',
      'Library is read-only while locked by another instance. Override the lock to enable edits.',
      holder_desc
    )
  );
}

/**
 * Replace the main-process allow-list of registered media file paths served via `media://`.
 * Side effect: mutates `app_state.registeredMediaPaths`.
 */
export function setRegisteredMediaPaths(app_state: AppState, file_paths: Iterable<string>): void {
  app_state.registeredMediaPaths = new Set(file_paths);
}

/**
 * Return the current OutputState mirror held by the main process.
 */
export function getOutputState(app_state: AppState): OutputState {
  return app_state.outputState;
}

/**
 * Register an output sink to receive broadcast OutputState updates and return an unsubscribe callback.
 * Side effect: mutates `app_state.sinks`.
 */
export function registerOutputSink(app_state: AppState, sink: OutputSink): () => void {
  app_state.sinks.set(sink.id, sink);
  return () => {
    if (app_state.sinks.get(sink.id) === sink) {
      app_state.sinks.delete(sink.id);
    }
  };
}

/**
 * Remove an output sink by identifier if present.
 * Side effect: mutates `app_state.sinks`.
 */
export function unregisterOutputSink(app_state: AppState, sink_id: string): void {
  app_state.sinks.delete(sink_id);
}

/**
 * Update the OutputState mirror, prune destroyed sinks, and fan out the state to all live sinks.
 * Side effect: mutates `app_state.outputState` and `app_state.sinks`; invokes `sink.send` on live sinks.
 */
export function broadcastOutputState(app_state: AppState, next_state: OutputState): OutputState {
  app_state.outputState = next_state;

  for (const [sink_id, sink] of app_state.sinks.entries()) {
    if (sink.isDestroyed()) {
      app_state.sinks.delete(sink_id);
      continue;
    }

    try {
      sink.send(next_state);
    } catch {
      // Ignore send errors if a sink closed mid-loop.
    }
  }

  return app_state.outputState;
}
