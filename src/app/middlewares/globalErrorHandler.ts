import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import config from '../config';
import AppError from '../errors/AppError';
import { handleCastError, handleDuplicateError, handleValidationError } from '../errors/handleMongooseErrors';
import { handleZodError } from '../errors/handleZodError';
import type { TErrorSource } from '../interface/error';
import { logger } from '../../logger/logger';

/**
 * Single place that turns any thrown error into a JSON response.
 *
 * Wire format: `{ success: false, message, errorSources, code? }`. The mobile
 * app and admin panel only read `message`, so that key must always be present.
 */
const globalErrorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let statusCode = 500;
  let message = 'Something went wrong';
  let errorSources: TErrorSource = [];
  let code: string | undefined;

  if (err instanceof ZodError) {
    ({ statusCode, message, errorSources } = handleZodError(err));
  } else if (err?.name === 'ValidationError') {
    ({ statusCode, message, errorSources } = handleValidationError(err));
  } else if (err?.name === 'CastError') {
    ({ statusCode, message, errorSources } = handleCastError(err));
  } else if (err?.code === 11000) {
    ({ statusCode, message, errorSources } = handleDuplicateError(err));
  } else if (err?.name === 'MulterError') {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message || 'Upload failed';
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
  } else if (err instanceof Error) {
    // Unexpected error: log it, but never leak internals in production.
    message = config.isProduction ? 'Internal server error' : err.message;
  }

  if (statusCode >= 500) logger.error(`${req.method} ${req.originalUrl}`, err);
  if (!errorSources.length) errorSources = [{ path: '', message }];

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,
    ...(code ? { code } : {}),
    ...(config.isProduction ? {} : { stack: err?.stack }),
  });
};

export default globalErrorHandler;
