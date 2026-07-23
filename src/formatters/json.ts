import type { LogRecord } from '../types.js';
import { safeStringify } from '../utils/safe-stringify.js';

/** Renders a record as a single newline-delimited JSON (NDJSON) line. */
export function formatJson(record: LogRecord): string {
  return `${safeStringify(record)}\n`;
}
