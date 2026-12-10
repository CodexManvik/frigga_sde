import { z } from 'zod';
import { slug, booleanString, objectId } from './common.js';

export const DEPENDENCY_TYPES = ['sync', 'async', 'datastore'];

// { from, to } means "from depends on to", both given as slugs.
export const createDependencySchema = z
  .strictObject({
    from: slug,
    to: slug,
    type: z.enum(DEPENDENCY_TYPES),
    critical: z.boolean().optional(),
  })
  .refine((body) => body.from !== body.to, {
    path: ['to'],
    message: 'A service cannot depend on itself',
    when: (payload) => payload.issues.length === 0,
  });

export const dependencyIdParamsSchema = z.object({ id: objectId });

export const blastRadiusQuerySchema = z.strictObject({
  depth: z.coerce.number().int().min(1).max(10).default(10),
  criticalOnly: booleanString,
});
