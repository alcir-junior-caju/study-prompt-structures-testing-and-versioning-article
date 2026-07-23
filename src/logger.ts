import pc from 'picocolors';
import { formatJson } from './formatters/json.js';
import { formatPretty } from './formatters/pretty.js';
import { LEVELS } from './levels.js';
import type {
  LogFormat,
  LoggerOptions,
  LogLevel,
  LogMeta,
  LogRecord,
  WritableSink,
} from './types.js';
import { serializeError } from './utils/serialize-error.js';

type ResolvedFormat = 'pretty' | 'json';

function resolveFormat(requested: LogFormat | undefined): ResolvedFormat {
  if (requested === 'json' || requested === 'pretty') return requested;

  const envFormat = process.env.LOG_FORMAT;
  if (envFormat === 'json' || envFormat === 'pretty') return envFormat;

  return process.stdout.isTTY ? 'pretty' : 'json';
}

function detectColors(): boolean {
  if (process.env.NO_COLOR) return false;
  if (process.env.FORCE_COLOR) return true;
  return Boolean(process.stdout.isTTY);
}

const defaultStdout: WritableSink = { write: (chunk) => void process.stdout.write(chunk) };
const defaultStderr: WritableSink = { write: (chunk) => void process.stderr.write(chunk) };

export class Logger {
  #name: string | undefined;
  #level: LogLevel;
  #format: ResolvedFormat;
  #colors: boolean;
  #timestamp: boolean;
  #stdout: WritableSink;
  #stderr: WritableSink;
  #base: LogMeta;

  constructor(options: LoggerOptions = {}) {
    this.#name = options.name;
    this.#level = options.level ?? 'info';
    this.#format = resolveFormat(options.format);
    this.#colors = options.colors ?? detectColors();
    this.#timestamp = options.timestamp ?? true;
    this.#stdout = options.stdout ?? defaultStdout;
    this.#stderr = options.stderr ?? defaultStderr;
    this.#base = options.base ?? {};
  }

  /** Returns a new logger that inherits this one's config and merges `bindings` into every record. */
  child(bindings: LogMeta = {}, overrides: Partial<LoggerOptions> = {}): Logger {
    const childName =
      overrides.name ?? (typeof bindings.name === 'string' ? bindings.name : undefined);
    const name = childName ? (this.#name ? `${this.#name}:${childName}` : childName) : this.#name;

    return new Logger({
      ...(name !== undefined ? { name } : {}),
      level: overrides.level ?? this.#level,
      format: overrides.format ?? this.#format,
      colors: overrides.colors ?? this.#colors,
      timestamp: overrides.timestamp ?? this.#timestamp,
      stdout: overrides.stdout ?? this.#stdout,
      stderr: overrides.stderr ?? this.#stderr,
      base: { ...this.#base, ...bindings },
    });
  }

  setLevel(level: LogLevel): void {
    this.#level = level;
  }

  getLevel(): LogLevel {
    return this.#level;
  }

  isLevelEnabled(level: LogLevel): boolean {
    return LEVELS[level].weight >= LEVELS[this.#level].weight;
  }

  trace(msg: string, meta?: LogMeta | Error): void {
    this.#write('trace', msg, meta);
  }

  debug(msg: string, meta?: LogMeta | Error): void {
    this.#write('debug', msg, meta);
  }

  info(msg: string, meta?: LogMeta | Error): void {
    this.#write('info', msg, meta);
  }

  warn(msg: string, meta?: LogMeta | Error): void {
    this.#write('warn', msg, meta);
  }

  error(msg: string, meta?: LogMeta | Error): void {
    this.#write('error', msg, meta);
  }

  fatal(msg: string, meta?: LogMeta | Error): void {
    this.#write('fatal', msg, meta);
  }

  /** Prints a bordered, attention-grabbing block - for banners like "server ready" messages. */
  box(message: string, options: { title?: string } = {}): void {
    const lines = message.split('\n');
    const contentWidth = Math.max(...lines.map((l) => l.length), options.title?.length ?? 0);
    const width = contentWidth + 2;

    const top = options.title
      ? `╭─ ${options.title} ${'─'.repeat(Math.max(width - options.title.length - 3, 0))}╮`
      : `╭${'─'.repeat(width)}╮`;
    const bottom = `╰${'─'.repeat(width)}╯`;
    const body = lines.map((l) => `│ ${l.padEnd(contentWidth)} │`).join('\n');

    const block = `${top}\n${body}\n${bottom}\n`;
    this.#stdout.write(this.#colors ? pc.cyan(block) : block);
  }

  #write(level: LogLevel, msg: string, meta?: LogMeta | Error): void {
    if (!this.isLevelEnabled(level)) return;

    const record: LogRecord = {
      ...this.#base,
      time: Date.now(),
      level,
      msg,
    };

    if (this.#name) record.name = this.#name;

    if (meta instanceof Error) {
      record.err = serializeError(meta);
    } else if (meta) {
      for (const [key, value] of Object.entries(meta)) {
        record[key] = value instanceof Error ? serializeError(value) : value;
      }
    }

    const sink = LEVELS[level].stream === 'stderr' ? this.#stderr : this.#stdout;
    const line =
      this.#format === 'json'
        ? formatJson(record)
        : formatPretty(record, { colors: this.#colors, timestamp: this.#timestamp });

    sink.write(line);
  }
}

export function createLogger(options?: LoggerOptions): Logger {
  return new Logger(options);
}
