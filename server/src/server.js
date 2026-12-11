import mongoose from 'mongoose';
import app from './app.js';
import config from './config.js';
import { removeOrphanEdges } from './services/serviceService.js';

async function start() {
  try {
    await mongoose.connect(config.mongodbUri);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  const orphans = await removeOrphanEdges();
  if (orphans > 0) console.log(`Removed ${orphans} dependencies whose service no longer exists`);

  const server = app.listen(config.port, () => {
    console.log(`ServiceMap API listening on port ${config.port}`);
  });

  // Finish in-flight requests, then close the database connection.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start();
