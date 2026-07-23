import { describe, expect, it } from 'vitest';
import type { WritableSink } from '../src/index.js';
import { createLogger } from '../src/index.js';

function collector() {
  const lines: string[] = [];
  const sink: WritableSink = { write: (chunk) => lines.push(chunk) };
  return { lines, sink };
}

function parseLine(line: string | undefined): Record<string, unknown> {
  if (line === undefined) throw new Error('expected a captured log line');
  return JSON.parse(line);
}

describe('Logger', () => {
  it('writes messages at or above the configured level', () => {
    const { lines, sink } = collector();
    const logger = createLogger({ format: 'json', stdout: sink, stderr: sink });

    logger.info('hello');

    expect(lines).toHaveLength(1);
    const parsed = parseLine(lines[0]);
    expect(parsed.msg).toBe('hello');
    expect(parsed.level).toBe('info');
  });

  it('suppresses messages below the configured level', () => {
    const { lines, sink } = collector();
    const logger = createLogger({ level: 'warn', format: 'json', stdout: sink, stderr: sink });

    logger.info('should not appear');
    logger.debug('should not appear either');

    expect(lines).toHaveLength(0);
  });

  it('routes trace/debug/info to stdout and warn/error/fatal to stderr', () => {
    const out = collector();
    const err = collector();
    const logger = createLogger({ format: 'json', stdout: out.sink, stderr: err.sink });

    logger.info('to stdout');
    logger.warn('to stderr');
    logger.error('also stderr');

    expect(out.lines).toHaveLength(1);
    expect(err.lines).toHaveLength(2);
  });

  it('merges bound context from child loggers and namespaces names', () => {
    const { lines, sink } = collector();
    const root = createLogger({
      name: 'app',
      format: 'json',
      stdout: sink,
      stderr: sink,
      base: { service: 'api' },
    });
    const child = root.child({ name: 'db', requestId: 'req_1' });

    child.info('query executed');

    const parsed = parseLine(lines[0]);
    expect(parsed.name).toBe('app:db');
    expect(parsed.service).toBe('api');
    expect(parsed.requestId).toBe('req_1');
  });

  it('keeps the parent namespace when a child adds context without a name', () => {
    const { lines, sink } = collector();
    const root = createLogger({ name: 'app', format: 'json', stdout: sink, stderr: sink });
    const child = root.child({ requestId: 'req_2' });

    child.info('handled');

    const parsed = parseLine(lines[0]);
    expect(parsed.name).toBe('app');
    expect(parsed.requestId).toBe('req_2');
  });

  it('serializes an Error passed directly as the meta argument', () => {
    const { lines, sink } = collector();
    const logger = createLogger({ format: 'json', stdout: sink, stderr: sink });

    logger.error('boom', new Error('kaboom'));

    const parsed = parseLine(lines[0]);
    const err = parsed.err as { message: string; stack: string };
    expect(err.message).toBe('kaboom');
    expect(err.stack).toContain('Error: kaboom');
  });

  it('serializes an Error nested inside a meta object', () => {
    const { lines, sink } = collector();
    const logger = createLogger({ format: 'json', stdout: sink, stderr: sink });

    logger.error('boom', { err: new Error('nested'), attempt: 3 });

    const parsed = parseLine(lines[0]);
    const err = parsed.err as { message: string };
    expect(err.message).toBe('nested');
    expect(parsed.attempt).toBe(3);
  });

  it('respects isLevelEnabled, getLevel and setLevel', () => {
    const logger = createLogger({ level: 'info' });
    expect(logger.getLevel()).toBe('info');
    expect(logger.isLevelEnabled('debug')).toBe(false);
    expect(logger.isLevelEnabled('warn')).toBe(true);

    logger.setLevel('debug');
    expect(logger.getLevel()).toBe('debug');
    expect(logger.isLevelEnabled('debug')).toBe(true);
  });

  it('resolves an explicit "auto" format via LOG_FORMAT instead of passing it through literally', () => {
    const { lines, sink } = collector();
    const previousEnv = process.env.LOG_FORMAT;
    process.env.LOG_FORMAT = 'json';

    try {
      const logger = createLogger({ format: 'auto', colors: false, stdout: sink, stderr: sink });
      logger.info('hi');
    } finally {
      if (previousEnv === undefined) delete process.env.LOG_FORMAT;
      else process.env.LOG_FORMAT = previousEnv;
    }

    expect(() => parseLine(lines[0])).not.toThrow();
  });

  it('renders a bordered box to stdout', () => {
    const { lines, sink } = collector();
    const logger = createLogger({ colors: false, stdout: sink, stderr: sink });

    logger.box('Ready', { title: 'app' });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('Ready');
    expect(lines[0]).toContain('╭');
    expect(lines[0]).toContain('╰');
  });
});
