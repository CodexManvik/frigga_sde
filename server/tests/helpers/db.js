import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Each test file calls connect() in beforeAll and disconnect() in afterAll,
// so every file gets its own fresh in-memory database.
let mongoServer;

export async function connect() {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}

export async function disconnect() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = undefined;
  }
}
