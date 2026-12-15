import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { DeliveryService } from './delivery.service';

const id = (req: Request) => String(req.params.id);

export const DeliveryController = {
  list: catchAsync(async (req: Request, res: Response) => {
    res.json(await DeliveryService.list(req.user!, String(req.query.scope ?? 'all')));
  }),
  get: catchAsync(async (req: Request, res: Response) => {
    res.json(await DeliveryService.get(req.user!, id(req)));
  }),
  create: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await DeliveryService.create(req.user!, req.body));
  }),
  claim: catchAsync(async (req: Request, res: Response) => {
    res.json(await DeliveryService.claim(req.user!, id(req)));
  }),
  updateStatus: catchAsync(async (req: Request, res: Response) => {
    res.json(await DeliveryService.updateStatus(req.user!, id(req), req.body.status));
  }),
  updateEta: catchAsync(async (req: Request, res: Response) => {
    res.json(await DeliveryService.updateEta(req.user!, id(req), req.body.eta, req.body.note));
  }),
  submitProof: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await DeliveryService.submitProof(req.user!, id(req), req.body));
  }),
  reportIssue: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await DeliveryService.reportIssue(req.user!, id(req), req.body));
  }),
};
