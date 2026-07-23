/**
 * JSON.stringify that never throws: breaks circular references, and
 * converts BigInt/Error values into representations JSON can carry.
 */
export function safeStringify(value: unknown, space?: number): string {
  const seen = new WeakSet<object>();

  return JSON.stringify(
    value,
    (_key, val) => {
      if (typeof val === 'bigint') return val.toString();

      if (val instanceof Error) {
        return { name: val.name, message: val.message, stack: val.stack };
      }

      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) return '[Circular]';
        seen.add(val);
      }

      return val;
    },
    space,
  );
}
