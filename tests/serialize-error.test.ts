import { describe, expect, it } from 'vitest';
import { serializeError } from '../src/utils/serialize-error.js';

describe('serializeError', () => {
  it('extracts name, message, and stack from an Error', () => {
    const err = new Error('bad input');
    const serialized = serializeError(err) as { name: string; message: string; stack?: string };

    expect(serialized.name).toBe('Error');
    expect(serialized.message).toBe('bad input');
    expect(serialized.stack).toContain('bad input');
  });

  it('walks the cause chain', () => {
    const root = new Error('root cause');
    const wrapped = new Error('wrapped', { cause: root });
    const serialized = serializeError(wrapped) as { cause?: { message: string } };

    expect(serialized.cause?.message).toBe('root cause');
  });

  it('carries custom enumerable properties along', () => {
    class HttpError extends Error {
      statusCode: number;
      constructor(message: string, statusCode: number) {
        super(message);
        this.name = 'HttpError';
        this.statusCode = statusCode;
      }
    }
    const serialized = serializeError(new HttpError('not found', 404)) as { statusCode: number };

    expect(serialized.statusCode).toBe(404);
  });

  it('passes non-Error values through unchanged', () => {
    expect(serializeError('just a string')).toBe('just a string');
    expect(serializeError(42)).toBe(42);
    expect(serializeError(null)).toBe(null);
  });

  it('guards against circular cause chains', () => {
    const a: Error & { cause?: unknown } = new Error('a');
    const b: Error & { cause?: unknown } = new Error('b', { cause: a });
    a.cause = b;

    expect(() => serializeError(a)).not.toThrow();
  });
});
