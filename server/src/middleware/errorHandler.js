import {
  AppError,
  validationError,
  conflictError,
  internalError,
  payloadTooLargeError,
} from '../errors.js';

// Turn any thrown value into an AppError.
function toAppError(err) {
  if (err instanceof AppError) return err;

  // express.json() could not parse the request body.
  if (err?.type === 'entity.parse.failed') {
    return validationError('Request body must be a JSON object; check the JSON syntax');
  }

  // express.json() refused a body over its size limit.
  if (err?.type === 'entity.too.large') {
    return payloadTooLargeError();
  }

  // Mongoose could not cast a value, e.g. a malformed ObjectId.
  if (err?.name === 'CastError') {
    return validationError(`Invalid value for ${err.path}`, [
      { path: err.path, message: `Invalid ${err.kind}` },
    ]);
  }

  // Mongoose schema validation failed: one detail per invalid field.
  if (err?.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return validationError('Validation failed', details);
  }

  // MongoDB unique index violation. The service layer checks for duplicates
  // first; this catches the race where two requests insert at once.
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyValue ?? err.keyPattern ?? {});
    const field = fields[0] ?? 'value';
    return conflictError(
      `${field} already exists`,
      fields.map((path) => ({ path, message: `${path} already exists` })),
    );
  }

  return internalError();
}

// The single error middleware. Express recognises it by its four arguments.
export function errorHandler(err, req, res, next) {
  const appError = toAppError(err);

  // Unexpected errors are logged here and never sent to the client.
  if (appError.code === 'INTERNAL') {
    console.error(`[${req.id ?? '-'}]`, err);
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      details: Array.isArray(appError.details) ? appError.details : [],
    },
  });
}
