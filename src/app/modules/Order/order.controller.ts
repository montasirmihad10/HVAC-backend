import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { OrderService } from './order.service';

export const OrderController = {
  listOrders: catchAsync(async (req: Request, res: Response) => {
    res.json(await OrderService.listOrders(req.user!, req.query));
  }),
  getOrder: catchAsync(async (req: Request, res: Response) => {
    res.json(await OrderService.getOrder(req.user!, String(req.params.id)));
  }),
  createOrder: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await OrderService.createOrder(req.user!, req.body));
  }),
};
