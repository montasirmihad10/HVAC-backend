/**
 * Operational error with an HTTP status. Throw it anywhere in a request
 * (controller, service, middleware); the global error handler turns it into
 * `{ success: false, message, ... }` with the given status.
 */
class AppError extends Error {
  public statusCode: number;
  /** Optional machine-readable code for clients (e.g. SESSION_EXPIRED). */
  public code?: string;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    Error.captureStackTrace?.(this, this.constructor);
  }

  /** `throw new AppError(401, 'Expired').withCode('SESSION_EXPIRED')` */
  withCode(code: string): this {
    this.code = code;
    return this;
  }
}

export default AppError;
