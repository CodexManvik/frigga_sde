import { timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { tooManyRequestsError, unauthorizedError } from '../errors.js';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const isRead = (req) => READ_METHODS.has(req.method);

function sameSecret(given, expected) {
  const a = Buffer.from(given ?? '');
  const b = Buffer.from(expected);
  // Compare in constant time so the key cannot be guessed byte by byte.
  return a.length === b.length && timingSafeEqual(a, b);
}

// With an API key configured, changes need a matching x-api-key header.
// Reads stay open: the catalog is meant to be looked at during an incident.
export function requireWriteKey(apiKey) {
  return (req, res, next) => {
    if (!apiKey || isRead(req)) return next();
    if (sameSecret(req.get('x-api-key'), apiKey)) return next();
    next(unauthorizedError());
  };
}

// Caps changes per client IP per minute. Reads are not limited.
export function limitWrites(perMinute) {
  if (!perMinute) return (req, res, next) => next();
  return rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    skip: isRead,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(tooManyRequestsError()),
  });
}
