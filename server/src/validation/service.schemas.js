import { z } from 'zod';

// Same rules as the Mongoose model, checked before a request reaches a controller.
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const slug = z
  .string()
  .min(2)
  .max(50)
  .regex(SLUG_PATTERN, 'slug must be lowercase letters, digits and single hyphens');

// Only http(s) URLs, so values like javascript:alert(1) are refused.
const httpUrl = z.url({ protocol: /^https?$/ });

const serviceFields = {
  name: z.string().trim().min(2).max(80),
  description: z.string().max(500).optional(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ownerTeam: z.string().trim().min(1),
  onCall: z.string().trim().min(1).optional(),
  repoUrl: httpUrl.optional(),
  runbookUrl: httpUrl.optional(),
  lifecycle: z.enum(['experimental', 'production', 'deprecated']).optional(),
  tags: z.array(z.string().trim().min(1)).max(10).optional(),
};

export const createServiceSchema = z.strictObject({ slug, ...serviceFields });

// slug is not a key here and the object is strict, so sending it is a 400.
export const patchServiceSchema = z
  .strictObject(serviceFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'At least one field is required',
    // Only check for an empty body when nothing else is wrong; otherwise a
    // body like { slug } would also get this misleading second error.
    when: (payload) => payload.issues.length === 0,
  });

export const listQuerySchema = z.object({
  tier: z.coerce.number().int().min(1).max(3).optional(),
  ownerTeam: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const slugParamsSchema = z.object({ slug });
