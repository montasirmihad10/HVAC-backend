import { Router, type Request, type Response } from 'express';
import { z } from 'zod';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../utils/catchAsync';
import { nowIso } from '../../utils/helpers';
import { isExpoToken, isFcmToken, sendPush } from '../../utils/push';
import { PushToken } from './pushToken.model';

const registerSchema = z.object({
  token: z
    .string({ error: 'A valid push token is required' })
    .refine((t) => isExpoToken(t) || isFcmToken(t), 'A valid push token is required'),
  platform: z.string().max(20).nullish(),
});

const router = Router();
router.use(auth());

/** Upsert the caller's device token (a token moves to whoever registered it last). */
router.post(
  '/register',
  validateRequest({ body: registerSchema }),
  catchAsync(async (req: Request, res: Response) => {
    const { token, platform } = req.body;
    await PushToken.updateOne(
      { token },
      {
        $set: {
          token,
          userId: req.user!.userId,
          role: req.user!.role,
          platform: platform ?? null,
          updatedAt: nowIso(),
        },
      },
      { upsert: true },
    );
    res.status(201).json({ ok: true });
  }),
);

/** Remove a device token (on logout). Only the owner's own token is removed. */
router.post(
  '/unregister',
  catchAsync(async (req: Request, res: Response) => {
    const token = req.body?.token;
    if (typeof token === 'string') await PushToken.deleteOne({ token, userId: req.user!.userId });
    res.json({ ok: true });
  }),
);

/** Send a test push to the caller's registered devices. */
router.post(
  '/test',
  catchAsync(async (req: Request, res: Response) => {
    const rows = await PushToken.find({ userId: req.user!.userId }, { token: 1 }).lean();
    const result = await sendPush(
      rows.map((r) => r.token),
      { title: 'GOODR', body: 'Push notifications are working 🎉', data: { type: 'test' } },
    );
    res.json({ registeredDevices: rows.length, ...result });
  }),
);

export const PushRoutes = router;
