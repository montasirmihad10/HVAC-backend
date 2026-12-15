import type mongoose from 'mongoose';

import type { TGenericErrorResponse } from '../interface/error';

export const handleValidationError = (err: mongoose.Error.ValidationError): TGenericErrorResponse => {
  const errorSources = Object.values(err.errors).map((val) => ({
    path: 'path' in val ? val.path : '',
    message: val.message,
  }));
  return { statusCode: 400, message: errorSources[0]?.message ?? 'Validation error', errorSources };
};

export const handleCastError = (err: mongoose.Error.CastError): TGenericErrorResponse => ({
  statusCode: 400,
  message: `Invalid value for ${err.path}`,
  errorSources: [{ path: err.path, message: err.message }],
});

export const handleDuplicateError = (err: { keyValue?: Record<string, unknown> }): TGenericErrorResponse => {
  const [field = '', value = ''] = Object.entries(err.keyValue ?? {})[0] ?? [];
  const message = value ? `${String(value)} already exists` : 'Duplicate value';
  return { statusCode: 409, message, errorSources: [{ path: field, message }] };
};
