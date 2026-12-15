import type { ZodError } from 'zod';

import type { TGenericErrorResponse } from '../interface/error';

/**
 * The mobile app and admin panel show `message` directly, so the top-level
 * message is the first human-readable issue (not a generic "Validation Error").
 */
export const handleZodError = (err: ZodError): TGenericErrorResponse => {
  const errorSources = err.issues.map((issue) => ({
    path: (issue.path[issue.path.length - 1] as string | number) ?? '',
    message: issue.message,
  }));
  return {
    statusCode: 400,
    message: errorSources[0]?.message ?? 'Validation error',
    errorSources,
  };
};
