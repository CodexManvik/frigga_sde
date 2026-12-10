import express from 'express';
import apiRoutes from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// Builds the Express app without listening or connecting to Mongo,
// so tests can use it directly with Supertest.
export function createApp() {
  const app = express();

  app.use(express.json());
  app.use('/api', apiRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
