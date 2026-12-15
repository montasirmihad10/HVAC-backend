import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { AddressService } from './address.service';

export const AddressController = {
  list: catchAsync(async (req: Request, res: Response) => {
    res.json(await AddressService.list(req.user!.userId));
  }),
  create: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await AddressService.save(req.user!.userId, req.body));
  }),
  update: catchAsync(async (req: Request, res: Response) => {
    res.json(await AddressService.save(req.user!.userId, req.body, String(req.params.id)));
  }),
  remove: catchAsync(async (req: Request, res: Response) => {
    res.json(await AddressService.remove(req.user!.userId, String(req.params.id)));
  }),
};
