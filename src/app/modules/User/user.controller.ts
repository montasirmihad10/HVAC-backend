import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { UserService } from './user.service';

export const UserController = {
  getProfile: catchAsync(async (req: Request, res: Response) => {
    res.json(await UserService.getProfile(req.user!.userId));
  }),
  updateProfile: catchAsync(async (req: Request, res: Response) => {
    res.json(await UserService.updateProfile(req.user!.userId, req.body));
  }),
  getNotificationPreferences: catchAsync(async (req: Request, res: Response) => {
    res.json(await UserService.getNotificationPreferences(req.user!.userId));
  }),
  updateNotificationPreferences: catchAsync(async (req: Request, res: Response) => {
    res.json(await UserService.updateNotificationPreferences(req.user!.userId, req.body));
  }),
};
