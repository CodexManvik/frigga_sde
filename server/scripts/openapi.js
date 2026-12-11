// Writes docs/openapi.json from the Zod schemas: `npm run openapi`.
import { writeFileSync } from 'node:fs';
import { buildOpenApi } from '../src/openapi.js';

const target = new URL('../../docs/openapi.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(buildOpenApi(), null, 2)}\n`);
console.log(`Wrote ${target.pathname}`);
