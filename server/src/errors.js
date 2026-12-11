// One error type for the whole app. The error middleware turns it into
// { error: { code, message, details } } with the matching HTTP status.
export class AppError extends Error {
  constructor(code, message, status, details = []) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// Helpers so code and status always travel together.
export const validationError = (message, details = []) =>
  new AppError('VALIDATION_ERROR', message, 400, details);

export const notFoundError = (message, details = []) =>
  new AppError('NOT_FOUND', message, 404, details);

export const conflictError = (message, details = []) =>
  new AppError('CONFLICT', message, 409, details);

export const cycleDetectedError = (message, details = []) =>
  new AppError('CYCLE_DETECTED', message, 409, details);

export const unauthorizedError = (message = 'A valid x-api-key header is required for changes') =>
  new AppError('UNAUTHORIZED', message, 401);

export const tooManyRequestsError = (message = 'Too many changes; slow down and try again shortly') =>
  new AppError('RATE_LIMITED', message, 429);

export const payloadTooLargeError = (message = 'Request body is larger than 100kb') =>
  new AppError('PAYLOAD_TOO_LARGE', message, 413);

export const internalError = (message = 'Internal server error', details = []) =>
  new AppError('INTERNAL', message, 500, details);
