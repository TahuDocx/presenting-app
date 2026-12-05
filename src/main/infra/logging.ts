/**
 * main/infra/logging -- Rotating file logger writing ISO-timestamped diagnostics to app.log.
 * Layer: main/infra  Rank: 2  (imports node:fs, node:path)
 * Invariant: Ensures logs_dir exists and rotates app.log -> app.1.log .. app.<maxFiles>.log at maxBytes.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface Logger {
  info(message: string, detail?: unknown): void;
  warn(message: string, detail?: unknown): void;
  error(message: string, detail?: unknown): void;
  getLogFilePath(): string;
}

export interface LoggerOptions {
  maxBytes?: number;
  maxFiles?: number;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_FILES = 5;

/**
 * Format an optional diagnostic detail value for single-line file logging.
 */
function formatDetail(detail: unknown): string {
  if (detail === undefined) {
    return '';
  }
  let raw_detail: string;
  if (detail instanceof Error) {
    raw_detail = detail.stack ?? detail.message;
  } else if (typeof detail === 'string') {
    raw_detail = detail;
  } else {
    try {
      raw_detail = JSON.stringify(detail);
    } catch {
      raw_detail = String(detail);
    }
  }
  // Keep each log entry on a single line so rotation and grep line counts stay predictable.
  return ` | ${raw_detail.replace(/\r?\n\s*/g, ' <- ')}`;
}

/**
 * Rotate `app.log` through `app.1.log` .. `app.<max_files>.log` when the active log exceeds `max_bytes`.
 * Side effect: renames and deletes log files inside `logs_dir`.
 */
function rotateIfNeeded(
  logs_dir: string,
  active_log_path: string,
  max_bytes: number,
  max_files: number
): void {
  const stat = fs.statSync(active_log_path, { throwIfNoEntry: false });
  if (!stat || stat.size < max_bytes) {
    return;
  }

  if (max_files <= 0) {
    fs.rmSync(active_log_path, { force: true });
    return;
  }

  const oldest_path = path.join(logs_dir, `app.${max_files}.log`);
  fs.rmSync(oldest_path, { force: true });

  for (let idx = max_files - 1; idx >= 1; idx -= 1) {
    const source_path = path.join(logs_dir, `app.${idx}.log`);
    const target_path = path.join(logs_dir, `app.${idx + 1}.log`);
    if (fs.existsSync(source_path)) {
      fs.renameSync(source_path, target_path);
    }
  }

  fs.renameSync(active_log_path, path.join(logs_dir, 'app.1.log'));
}

/**
 * Create a rotating file logger rooted at `logs_dir`.
 * Side effect: creates `logs_dir` synchronously if it does not yet exist.
 */
export function createLogger(logs_dir: string, options: LoggerOptions = {}): Logger {
  const max_bytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const max_files = options.maxFiles ?? DEFAULT_MAX_FILES;
  const log_file_path = path.join(logs_dir, 'app.log');

  fs.mkdirSync(logs_dir, { recursive: true });

  const writeLine = (level: 'INFO' | 'WARN' | 'ERROR', message: string, detail?: unknown): void => {
    fs.mkdirSync(logs_dir, { recursive: true });
    rotateIfNeeded(logs_dir, log_file_path, max_bytes, max_files);
    const line = `[${new Date().toISOString()}] [${level}] ${message}${formatDetail(detail)}\n`;
    fs.appendFileSync(log_file_path, line, 'utf8');
  };

  return {
    info(message: string, detail?: unknown): void {
      writeLine('INFO', message, detail);
    },
    warn(message: string, detail?: unknown): void {
      writeLine('WARN', message, detail);
    },
    error(message: string, detail?: unknown): void {
      writeLine('ERROR', message, detail);
    },
    getLogFilePath(): string {
      return log_file_path;
    }
  };
}
