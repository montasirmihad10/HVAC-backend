import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { BillingService } from './billing.service';

export const BillingController = {
  listPaymentMethods: catchAsync(async (req: Request, res: Response) => {
    res.json(await BillingService.listPaymentMethods(req.user!.userId));
  }),
  addPaymentMethod: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await BillingService.addPaymentMethod(req.user!.userId, req.body));
  }),
  deletePaymentMethod: catchAsync(async (req: Request, res: Response) => {
    res.json(await BillingService.deletePaymentMethod(req.user!.userId, String(req.params.id)));
  }),
  setDefaultPaymentMethod: catchAsync(async (req: Request, res: Response) => {
    res.json(await BillingService.setDefaultPaymentMethod(req.user!.userId, String(req.params.id)));
  }),
  listInvoices: catchAsync(async (req: Request, res: Response) => {
    res.json(await BillingService.listInvoices(req.user!.userId));
  }),
  payInvoice: catchAsync(async (req: Request, res: Response) => {
    res.json(await BillingService.payInvoice(req.user!.userId, String(req.params.id)));
  }),
};
