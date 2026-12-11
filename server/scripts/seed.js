// Replaces all services, dependencies and observed traffic with the demo data.
// Usage: npm run seed   (uses MONGODB_URI from .env)
//        node scripts/seed.js --if-empty   (skips when services already exist;
//        the Docker image uses this so a restart never wipes the catalog)
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import config from '../src/config.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { wouldCreateCycle } from '../src/graph/cycle.js';
import { ObservedCall } from '../src/models/ObservedCall.js';
import { ingestSpans } from '../src/services/driftService.js';
import { SERVICES, DEPENDENCIES, QUIET_DEPENDENCIES, UNDECLARED_CALLS } from './seedData.js';

// Builds parent/child span pairs, one trace per call, as a tracer would
// export them. Call counts vary per edge but are deterministic.
export function demoSpans() {
  const quiet = new Set(QUIET_DEPENDENCIES.map(([from, to]) => `${from}>${to}`));
  const pairs = [
    ...DEPENDENCIES.map(([from, to]) => [from, to]).filter(([from, to]) => !quiet.has(`${from}>${to}`)),
    ...UNDECLARED_CALLS,
  ];
  const spans = [];
  pairs.forEach(([from, to], i) => {
    const calls = 12 + ((i * 7) % 30);
    for (let n = 0; n < calls; n++) {
      const traceId = `t${i}-${n}`;
      spans.push({ traceId, spanId: 'a', service: from });
      spans.push({ traceId, spanId: 'b', parentSpanId: 'a', service: to });
    }
  });
  return spans;
}

export async function seed() {
  await Promise.all([Dependency.deleteMany({}), Service.deleteMany({}), ObservedCall.deleteMany({})]);
  const services = await Service.insertMany(SERVICES);
  const idBySlug = new Map(services.map((s) => [s.slug, s._id]));

  // Same guarantee as the API: refuse demo data that contains a cycle.
  const edges = [];
  for (const [from, to, , critical] of DEPENDENCIES) {
    const cycle = wouldCreateCycle(edges, from, to);
    if (cycle) throw new Error(`Seed data has a cycle: ${cycle.join(' -> ')}`);
    edges.push({ from, to, critical });
  }

  await Dependency.insertMany(
    DEPENDENCIES.map(([from, to, type, critical]) => ({
      from: idBySlug.get(from),
      to: idBySlug.get(to),
      type,
      critical,
    })),
  );
  const traffic = await ingestSpans(demoSpans());
  return { services: SERVICES.length, dependencies: DEPENDENCIES.length, calls: traffic.calls.length };
}

// Run only when called directly (not when imported by tests).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await mongoose.connect(config.mongodbUri);
    if (process.argv.includes('--if-empty') && (await Service.estimatedDocumentCount()) > 0) {
      console.log('Catalog already has data; skipping the seed.');
    } else {
      const counts = await seed();
      console.log(
        `Seeded ${counts.services} services, ${counts.dependencies} dependencies and traffic for ${counts.calls} calls.`,
      );
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
