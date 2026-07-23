export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export type LogFormat = 'pretty' | 'json' | 'auto';

export type LogMeta = Record<string, unknown>;

/** Minimal sink contract so tests can capture output without a real stream. */
export interface WritableSink {
  write(chunk: string): void;
}

export interface SerializedError {
  name: string;
  message: string;
  stack?: string;
  cause?: SerializedError | unknown;
  [key: string]: unknown;
}

export interface LogRecord {
  time: number;
  level: LogLevel;
  name?: string;
  msg: string;
  err?: SerializedError | unknown;
  [key: string]: unknown;
}

export interface LoggerOptions {
  /** Namespace prepended to log lines, e.g. "app" or "app:db" for child loggers. */
  name?: string;
  /** Minimum level that will be emitted. Defaults to "info". */
  level?: LogLevel;
  /** "pretty" for colored/human output, "json" for NDJSON, "auto" picks based on TTY. */
  format?: LogFormat;
  /** Force-enable/disable ANSI colors. Defaults to TTY + NO_COLOR/FORCE_COLOR detection. */
  colors?: boolean;
  /** Include a wall-clock timestamp in pretty output. Defaults to true. */
  timestamp?: boolean;
  /** Sink for trace/debug/info. Defaults to process.stdout. */
  stdout?: WritableSink;
  /** Sink for warn/error/fatal. Defaults to process.stderr. */
  stderr?: WritableSink;
  /** Fields merged into every record written by this logger and its children. */
  base?: LogMeta;
}
