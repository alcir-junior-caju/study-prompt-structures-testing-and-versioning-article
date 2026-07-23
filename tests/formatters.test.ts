import { describe, expect, it } from 'vitest';
import { formatJson } from '../src/formatters/json.js';
import { formatPretty } from '../src/formatters/pretty.js';
import type { LogRecord } from '../src/types.js';

describe('formatJson', () => {
  it('produces a single newline-terminated JSON line with the record fields', () => {
    const record: LogRecord = { time: 0, level: 'info', msg: 'hi' };
    const line = formatJson(record);

    expect(line.endsWith('\n')).toBe(true);
    expect(JSON.parse(line)).toEqual(record);
  });

  it('does not throw on circular references in meta', () => {
    const circular: Record<string, unknown> = { time: 0, level: 'info', msg: 'hi' };
    circular.self = circular;

    expect(() => formatJson(circular as unknown as LogRecord)).not.toThrow();
  });
});

describe('formatPretty', () => {
  it('includes the level label, namespace and message with colors disabled', () => {
    const record: LogRecord = { time: 0, level: 'warn', name: 'app:db', msg: 'careful' };
    const line = formatPretty(record, { colors: false, timestamp: false });

    expect(line).toContain('WARN');
    expect(line).toContain('app:db');
    expect(line).toContain('careful');
  });

  it('renders extra meta fields inline', () => {
    const record: LogRecord = { time: 0, level: 'info', msg: 'query', durationMs: 12 };
    const line = formatPretty(record, { colors: false, timestamp: false });

    expect(line).toContain('durationMs');
    expect(line).toContain('12');
  });

  it('appends the error stack on its own line when err is present', () => {
    const record: LogRecord = {
      time: 0,
      level: 'error',
      msg: 'failed',
      err: { name: 'Error', message: 'oops', stack: 'Error: oops\n    at test' },
    };
    const line = formatPretty(record, { colors: false, timestamp: false });

    expect(line).toContain('Error: oops\n    at test');
  });

  it('prefixes a formatted timestamp when timestamp is enabled', () => {
    const record: LogRecord = { time: Date.UTC(2026, 0, 1, 12, 30, 0), level: 'info', msg: 'hi' };
    const line = formatPretty(record, { colors: false, timestamp: true });

    expect(line).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}/);
  });
});
