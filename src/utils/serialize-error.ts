import type { SerializedError } from '../types.js';

const OWN_KEYS = new Set(['name', 'message', 'stack', 'cause']);

/**
 * Turns an Error (including chained `cause`s) into a plain, JSON-safe object.
 * Non-Error values pass through untouched so callers can log arbitrary meta.
 */
export function serializeError(
  input: unknown,
  seen = new WeakSet<object>(),
): SerializedError | unknown {
  if (!(input instanceof Error)) return input;

  if (seen.has(input)) {
    return { name: input.name, message: '[Circular]' };
  }
  seen.add(input);

  const serialized: SerializedError = {
    name: input.name,
    message: input.message,
    ...(input.stack !== undefined ? { stack: input.stack } : {}),
  };

  if (input.cause !== undefined) {
    serialized.cause = serializeError(input.cause, seen);
  }

  for (const key of Object.keys(input)) {
    if (OWN_KEYS.has(key)) continue;
    serialized[key] = (input as unknown as Record<string, unknown>)[key];
  }

  return serialized;
}
