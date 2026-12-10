import { validationError } from '../errors.js';

// validate({ body, query, params }) checks each part of the request against
// its Zod schema. Parsed values go to req.validated.body / .query / .params;
// req.body, req.query and req.params are never changed.
// Controllers read only from req.validated.
export function validate(schemas) {
  return (req, res, next) => {
    const validated = {};
    const details = [];

    for (const part of ['body', 'query', 'params']) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      return next(validationError('Request validation failed', details));
    }

    req.validated = validated;
    next();
  };
}
