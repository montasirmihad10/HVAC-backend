import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

type Schemas = { body?: ZodType; query?: ZodType; params?: ZodType };

/**
 * Validate the request before the controller runs. A failure throws a ZodError
 * that the global handler turns into a 400 with the first issue as `message`.
 *
 * The parsed body replaces `req.body`, so schemas can trim/coerce values; use
 * `z.looseObject` where a route must keep fields the schema doesn't list.
 */
const validateRequest = (schemas: Schemas) => async (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (schemas.body) req.body = await schemas.body.parseAsync(req.body ?? {});
    if (schemas.query) await schemas.query.parseAsync(req.query);
    if (schemas.params) await schemas.params.parseAsync(req.params);
    next();
  } catch (err) {
    next(err);
  }
};

export default validateRequest;
