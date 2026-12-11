import { randomUUID } from 'node:crypto';

const SAFE_ID = /^[\w-]{1,100}$/;

// Gives every request an id (reusing a well-formed incoming X-Request-Id),
// returns it in the X-Request-Id header, and logs one line per request, so a
// user's error report can be matched to the server log.
export function requestId({ log = true } = {}) {
  return (req, res, next) => {
    const incoming = req.get('x-request-id');
    req.id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.set('X-Request-Id', req.id);
    if (log) {
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        console.log(`[${req.id}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
      });
    }
    next();
  };
}
