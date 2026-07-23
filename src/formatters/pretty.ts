import { inspect } from 'node:util';
import pc from 'picocolors';
import { LEVELS } from '../levels.js';
import type { LogRecord, SerializedError } from '../types.js';

export interface PrettyOptions {
  colors: boolean;
  timestamp: boolean;
}

const RESERVED = new Set(['time', 'level', 'name', 'msg', 'err']);

function formatTime(time: number): string {
  const d = new Date(time);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function isSerializedError(value: unknown): value is SerializedError {
  return typeof value === 'object' && value !== null && 'message' in value;
}

/** Renders a record as a single human-friendly, colorized terminal line. */
export function formatPretty(record: LogRecord, options: PrettyOptions): string {
  const info = LEVELS[record.level];
  const paint = options.colors ? info.color : (text: string) => text;
  const dim = options.colors ? pc.dim : (text: string) => text;
  const bold = options.colors ? pc.bold : (text: string) => text;

  const parts: string[] = [];

  if (options.timestamp) {
    parts.push(dim(formatTime(record.time)));
  }

  parts.push(bold(paint(`${info.symbol} ${info.label.padEnd(5)}`)));

  if (record.name) {
    parts.push(dim(record.name));
  }

  parts.push(record.msg);

  const extra: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (!RESERVED.has(key)) extra[key] = record[key];
  }

  if (Object.keys(extra).length > 0) {
    parts.push(
      dim(inspect(extra, { colors: options.colors, depth: 4, breakLength: 80, compact: true })),
    );
  }

  let line = `${parts.join('  ')}\n`;

  if (record.err !== undefined) {
    const red = options.colors ? pc.red : (text: string) => text;
    const detail = isSerializedError(record.err)
      ? (record.err.stack ?? record.err.message)
      : inspect(record.err);
    line += `${red(String(detail))}\n`;
  }

  return line;
}
