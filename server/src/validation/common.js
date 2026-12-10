import { z } from 'zod';

// Shared by every schema that takes a service slug.
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const slug = z
  .string()
  .min(2)
  .max(50)
  .regex(SLUG_PATTERN, 'slug must be lowercase letters, digits and single hyphens');

// Query strings arrive as text. 'true' -> true, 'false' or absent -> false.
// (z.coerce.boolean() would turn the string 'false' into true.)
export const booleanString = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true');

// A MongoDB ObjectId: 24 hex characters. Checked here so a bad id is a 400,
// never a Mongoose CastError or a 500.
export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'must be a valid id');
