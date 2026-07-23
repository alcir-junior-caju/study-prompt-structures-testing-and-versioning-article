import { createLogger } from '../src/index.js';

const logger = createLogger({ name: 'app', level: 'trace' });

logger.box('Server ready at http://localhost:3000', { title: 'study-prompt' });

logger.trace('Tracing request pipeline', { requestId: 'req_1' });
logger.debug('Cache miss', { key: 'user:42' });
logger.info('Server started', { port: 3000 });

const db = logger.child({ name: 'db' });
db.warn('Slow query detected', { durationMs: 812, query: 'SELECT * FROM users' });

try {
  throw new Error('Connection refused', { cause: new Error('ECONNREFUSED') });
} catch (err) {
  db.error('Failed to connect to database', err as Error);
}

logger.fatal('Unrecoverable state, shutting down', { reason: 'out-of-memory' });

// Force structured output regardless of TTY, e.g. for shipping to a log collector.
const metrics = createLogger({ name: 'metrics', format: 'json' });
metrics.info('Request completed', {
  method: 'GET',
  path: '/health',
  statusCode: 200,
  durationMs: 4,
});
