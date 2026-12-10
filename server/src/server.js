import mongoose from 'mongoose';
import app from './app.js';
import config from './config.js';

async function start() {
  try {
    await mongoose.connect(config.mongodbUri);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`ServiceMap API listening on port ${config.port}`);
  });
}

start();
