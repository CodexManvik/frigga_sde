import { ObservedCall } from '../models/ObservedCall.js';
import { Service } from '../models/Service.js';
import { deriveCalls, driftReport } from '../drift/drift.js';
import { loadEdges } from './dependencyService.js';

// Stores the calls found in a batch of spans. Returns what was recorded.
export async function ingestSpans(spans, { at = new Date() } = {}) {
  const calls = deriveCalls(spans);
  if (calls.length > 0) {
    await ObservedCall.bulkWrite(
      calls.map(({ from, to, calls: n }) => ({
        updateOne: {
          filter: { from, to },
          update: { $inc: { calls: n }, $max: { lastSeen: at } },
          upsert: true,
        },
      })),
    );
  }
  return { spans: spans.length, calls };
}

export async function getDrift({ windowDays }) {
  const since = new Date(Date.now() - windowDays * 86_400_000);
  const [declared, observed, slugs] = await Promise.all([
    loadEdges(),
    ObservedCall.find().lean(),
    Service.distinct('slug'),
  ]);
  return { windowDays, ...driftReport({ declared, observed, known: new Set(slugs), since }) };
}
