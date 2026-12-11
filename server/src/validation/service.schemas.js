import { z } from 'zod';
import { slug, booleanString } from './common.js';

// Same rules as the Mongoose model, checked before a request reaches a controller.

// Only http(s) URLs, so values like javascript:alert(1) are refused.
const httpUrl = z.url({ protocol: /^https?$/ });

const serviceFields = {
  name: z.string().trim().min(2).max(80),
  description: z.string().max(500).optional(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)], { error: 'tier must be the number 1, 2 or 3' }),
  ownerTeam: z.string().trim().min(1),
  onCall: z.string().trim().min(1).optional(),
  repoUrl: httpUrl.optional(),
  runbookUrl: httpUrl.optional(),
  lifecycle: z.enum(['experimental', 'production', 'deprecated']).optional(),
  tags: z.array(z.string().trim().min(1)).max(10).optional(),
};

export const createServiceSchema = z.strictObject({ slug, ...serviceFields });

// On PATCH, null clears an optional field (for example a stale runbook link).
const CLEARABLE = ['description', 'onCall', 'repoUrl', 'runbookUrl', 'tags'];
const patchFields = Object.fromEntries(
  Object.entries(serviceFields).map(([key, schema]) => [
    key,
    CLEARABLE.includes(key) ? schema.nullable() : schema,
  ]),
);

// slug is not a key here and the object is strict, so sending it is a 400.
export const patchServiceSchema = z
  .strictObject(patchFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'At least one field is required',
    // Only check for an empty body when nothing else is wrong; otherwise a
    // body like { slug } would also get this misleading second error.
    when: (payload) => payload.issues.length === 0,
  });

// Strict, so a misspelt filter (?teir=1) is a 400 instead of silently ignored.
export const listQuerySchema = z.strictObject({
  tier: z.coerce.number().int().min(1).max(3).optional(),
  ownerTeam: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const slugParamsSchema = z.object({ slug });

// DELETE /services/:slug?force=true also deletes every edge touching the service.
export const deleteServiceQuerySchema = z.strictObject({ force: booleanString });
