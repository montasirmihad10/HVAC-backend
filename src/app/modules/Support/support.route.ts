import { Router, type Request, type Response } from 'express';
import { z } from 'zod';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../utils/catchAsync';
import { SupportService } from './support.service';

export const messageTextSchema = z.object({
  text: z.string({ error: 'Message text is required' }).trim().min(1, 'Message text is required').max(4000),
});

const router = Router();
router.use(auth());

router.get(
  '/faqs',
  catchAsync(async (_req: Request, res: Response) => {
    res.json(await SupportService.getFaqs());
  }),
);

router.get(
  '/thread',
  catchAsync(async (req: Request, res: Response) => {
    res.json(await SupportService.getThread(req.user!.userId));
  }),
);

router.post(
  '/messages',
  validateRequest({ body: messageTextSchema }),
  catchAsync(async (req: Request, res: Response) => {
    res.status(201).json(await SupportService.sendMessage(req.user!.userId, req.body.text));
  }),
);

export const SupportRoutes = router;
