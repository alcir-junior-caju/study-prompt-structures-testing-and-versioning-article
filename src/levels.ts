import pc from 'picocolors';
import type { LogLevel } from './types.js';

interface LevelInfo {
  weight: number;
  label: string;
  symbol: string;
  color: (text: string) => string;
  stream: 'stdout' | 'stderr';
}

export const LEVELS: Record<LogLevel, LevelInfo> = {
  trace: { weight: 10, label: 'TRACE', symbol: '·', color: pc.dim, stream: 'stdout' },
  debug: { weight: 20, label: 'DEBUG', symbol: '◆', color: pc.cyan, stream: 'stdout' },
  info: { weight: 30, label: 'INFO', symbol: 'ℹ', color: pc.blue, stream: 'stdout' },
  warn: { weight: 40, label: 'WARN', symbol: '⚠', color: pc.yellow, stream: 'stderr' },
  error: { weight: 50, label: 'ERROR', symbol: '✖', color: pc.red, stream: 'stderr' },
  fatal: {
    weight: 60,
    label: 'FATAL',
    symbol: '✖',
    color: (text: string) => pc.bgRed(pc.white(text)),
    stream: 'stderr',
  },
};

export const LEVEL_ORDER: LogLevel[] = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
