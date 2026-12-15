import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { QuoteService } from './quote.service';

export const QuoteController = {
  list: catchAsync(async (req: Request, res: Response) => {
    res.json(await QuoteService.list(req.user!.userId, req.query));
  }),
  get: catchAsync(async (req: Request, res: Response) => {
    res.json(await QuoteService.get(req.user!.userId, String(req.params.id)));
  }),
  submit: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await QuoteService.submit(req.user!.userId, req.body));
  }),
  accept: catchAsync(async (req: Request, res: Response) => {
    res.json(await QuoteService.accept(req.user!.userId, String(req.params.id)));
  }),
};
