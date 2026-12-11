// Replaces all services and dependencies with the demo data.
// Usage: npm run seed   (uses MONGODB_URI from .env)
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import config from '../src/config.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { wouldCreateCycle } from '../src/graph/cycle.js';
import { SERVICES, DEPENDENCIES } from './seedData.js';

export async function seed() {
  await Promise.all([Dependency.deleteMany({}), Service.deleteMany({})]);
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
  return { services: SERVICES.length, dependencies: DEPENDENCIES.length };
}

// Run only when called directly (not when imported by tests).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await mongoose.connect(config.mongodbUri);
    const counts = await seed();
    console.log(`Seeded ${counts.services} services and ${counts.dependencies} dependencies.`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
