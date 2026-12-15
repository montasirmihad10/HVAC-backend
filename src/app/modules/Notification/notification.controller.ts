import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { NotificationService } from './notification.service';

export const NotificationController = {
  list: catchAsync(async (req: Request, res: Response) => {
    res.json(await NotificationService.list(req.user!.userId));
  }),
  markRead: catchAsync(async (req: Request, res: Response) => {
    res.json(await NotificationService.markRead(req.user!.userId, String(req.params.id)));
  }),
  markAllRead: catchAsync(async (req: Request, res: Response) => {
    res.json(await NotificationService.markAllRead(req.user!.userId));
  }),
};
