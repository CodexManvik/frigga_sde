import { notFoundError } from '../errors.js';

// Runs after every router: anything that reaches it matched no route.
export function notFound(req, res, next) {
  next(notFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}
