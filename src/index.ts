export { createLogger, Logger } from './logger.js';
export type {
  LogFormat,
  LoggerOptions,
  LogLevel,
  LogMeta,
  LogRecord,
  SerializedError,
  WritableSink,
} from './types.js';

import { createLogger } from './logger.js';

/** Ready-to-use default logger (name-less, level "info", format auto-detected). */
export const logger = createLogger();
