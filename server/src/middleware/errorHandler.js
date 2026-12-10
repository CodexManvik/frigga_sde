import { AppError, validationError, internalError } from '../errors.js';

// Turn any thrown value into an AppError.
function toAppError(err) {
  if (err instanceof AppError) return err;

  // express.json() could not parse the request body.
  if (err?.type === 'entity.parse.failed') {
    return validationError('Request body is not valid JSON');
  }

  // Mongoose could not cast a value, e.g. a malformed ObjectId.
  if (err?.name === 'CastError') {
    return validationError(`Invalid value for ${err.path}`, [
      { path: err.path, message: `Invalid ${err.kind}` },
    ]);
  }

  return internalError();
}

// The single error middleware. Express recognises it by its four arguments.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const appError = toAppError(err);

  // Unexpected errors are logged here and never sent to the client.
  if (appError.status >= 500) {
    console.error(err);
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      details: Array.isArray(appError.details) ? appError.details : [],
    },
  });
}
