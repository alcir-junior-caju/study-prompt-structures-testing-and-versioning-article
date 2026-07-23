import { describe, expect, it } from 'vitest';
import { safeStringify } from '../src/utils/safe-stringify.js';

describe('safeStringify', () => {
  it('serializes plain objects like JSON.stringify', () => {
    expect(safeStringify({ a: 1 })).toBe('{"a":1}');
  });

  it('replaces circular references instead of throwing', () => {
    const obj: Record<string, unknown> = { a: 1 };
    obj.self = obj;

    expect(() => safeStringify(obj)).not.toThrow();
    expect(safeStringify(obj)).toContain('"[Circular]"');
  });

  it('stringifies bigint values', () => {
    expect(safeStringify({ big: 10n })).toBe('{"big":"10"}');
  });

  it('inlines Error values as plain objects', () => {
    const result = safeStringify({ err: new Error('oops') });
    const parsed = JSON.parse(result);

    expect(parsed.err.message).toBe('oops');
    expect(typeof parsed.err.stack).toBe('string');
  });
});
