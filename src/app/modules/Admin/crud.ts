import type { Request, Response } from 'express';
import type { Model } from 'mongoose';
import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync';
import { randomId } from '../../utils/helpers';

/** Drop Mongo operators / internal keys from a client-supplied document. */
const sanitize = (body: unknown): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(body && typeof body === 'object' ? body : {}).filter(
      ([k]) => !k.startsWith('$') && !k.includes('.') && !['_id', 'created', 'modified'].includes(k),
    ),
  );

/**
 * Generic CRUD for admin-owned collections. The admin panel generates ids
 * optimistically, so create upserts by `id`. Unknown fields are ignored by the
 * schema (strict mode), operators are stripped.
 */
export function crud(model: Model<any>, idPrefix: string) {
  return {
    list: catchAsync(async (_req: Request, res: Response) => {
      const rows = await model.find().sort({ created: -1 });
      res.json(rows.map((r) => r.toJSON()));
    }),

    create: catchAsync(async (req: Request, res: Response) => {
      const body = sanitize(req.body);
      const id = typeof body.id === 'string' && body.id ? body.id : randomId(idPrefix);
      const doc = await model.findOneAndUpdate(
        { id },
        { $set: { ...body, id } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
      );
      res.status(201).json(doc.toJSON());
    }),

    update: catchAsync(async (req: Request, res: Response) => {
      const { id: _ignored, ...patch } = sanitize(req.body);
      const doc = await model.findOneAndUpdate(
        { id: String(req.params.id) },
        { $set: patch },
        { returnDocument: 'after', runValidators: true },
      );
      if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'Not found');
      res.json(doc.toJSON());
    }),

    remove: catchAsync(async (req: Request, res: Response) => {
      await model.deleteOne({ id: String(req.params.id) });
      res.json({ id: req.params.id });
    }),
  };
}
