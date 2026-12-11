import mongoose from 'mongoose';

// A lease on the dependency graph, shared by every API instance through
// MongoDB. _id names the lock, owner is a random token for the current
// holder, and expiresAt lets a lock left by a crashed instance be taken over.
const graphLockSchema = new mongoose.Schema(
  {
    _id: { type: String },
    owner: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

export const GraphLock = mongoose.model('GraphLock', graphLockSchema);
