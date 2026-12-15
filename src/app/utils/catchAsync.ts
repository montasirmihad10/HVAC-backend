import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Wrap an async handler so a thrown/rejected error reaches the global error handler. */
const catchAsync =
  (fn: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export default catchAsync;
