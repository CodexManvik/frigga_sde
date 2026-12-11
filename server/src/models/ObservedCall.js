import mongoose from 'mongoose';

// Calls between services seen in trace data, aggregated per (from, to).
// Slugs, not ids: traces name services, and a call may arrive before the
// service is in the catalog.
const observedCallSchema = new mongoose.Schema(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    calls: { type: Number, required: true, min: 0 },
    lastSeen: { type: Date, required: true },
  },
  { versionKey: false },
);
observedCallSchema.index({ from: 1, to: 1 }, { unique: true });

export const ObservedCall = mongoose.model('ObservedCall', observedCallSchema);
