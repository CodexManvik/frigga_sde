import express from 'express';
import helmet from 'helmet';
import apiRoutes from './routes/index.js';
import config from './config.js';
import { requestId } from './middleware/requestId.js';
import { limitWrites, requireWriteKey } from './middleware/writeGuard.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// Builds the Express app without listening or connecting to Mongo,
// so tests can use it directly with Supertest. Options override config.
export function createApp({
  apiKey = config.apiKey,
  writeRateLimit = config.logRequests ? config.writeRateLimit : 0,
  logRequests = config.logRequests,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(requestId({ log: logRequests }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', requireWriteKey(apiKey), limitWrites(writeRateLimit), apiRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
