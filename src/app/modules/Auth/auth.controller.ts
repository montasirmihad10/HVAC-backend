import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { AuthService } from './auth.service';

export const AuthController = {
  login: catchAsync(async (req: Request, res: Response) => {
    const { email, password, role } = req.body;
    res.json(await AuthService.login(email, password, role));
  }),

  register: catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await AuthService.register(req.body));
  }),

  forgotPassword: catchAsync(async (req: Request, res: Response) => {
    await AuthService.forgotPassword(req.body.email);
    res.json({ ok: true });
  }),

  verifyOtp: catchAsync(async (req: Request, res: Response) => {
    await AuthService.verifyOtp(req.body.email, req.body.code);
    res.json({ valid: true });
  }),

  resetPassword: catchAsync(async (req: Request, res: Response) => {
    const { email, otp, newPassword } = req.body;
    await AuthService.resetPassword(email, otp, newPassword);
    res.json({ ok: true });
  }),

  me: catchAsync(async (req: Request, res: Response) => {
    res.json(await AuthService.me(req.user!.userId));
  }),

  changePassword: catchAsync(async (req: Request, res: Response) => {
    await AuthService.changePassword(req.user!.userId, req.body.currentPassword, req.body.newPassword);
    res.json({ ok: true });
  }),

  requestDelete: catchAsync(async (req: Request, res: Response) => {
    await AuthService.requestDelete(req.body.email, req.body.password);
    res.json({ ok: true });
  }),

  deleteAccount: catchAsync(async (req: Request, res: Response) => {
    await AuthService.deleteAccount(req.user!.userId);
    res.json({ ok: true, message: 'Account deleted successfully' });
  }),
};
