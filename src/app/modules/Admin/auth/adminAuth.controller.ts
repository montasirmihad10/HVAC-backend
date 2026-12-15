import type { Request, Response } from 'express';

import catchAsync from '../../../utils/catchAsync';
import { AdminAuthService } from './adminAuth.service';

export const AdminAuthController = {
  login: catchAsync(async (req: Request, res: Response) => {
    res.json(await AdminAuthService.login(req.body.email, req.body.password));
  }),
  me: catchAsync(async (req: Request, res: Response) => {
    res.json(await AdminAuthService.me(req.user!.userId));
  }),
  /** No self-service reset for admins: always ok (no account enumeration). */
  forgot: catchAsync(async (_req: Request, res: Response) => {
    res.json({ ok: true });
  }),
  changePassword: catchAsync(async (req: Request, res: Response) => {
    await AdminAuthService.changePassword(req.user!.userId, req.body.currentPassword, req.body.newPassword);
    res.json({ ok: true });
  }),
};
