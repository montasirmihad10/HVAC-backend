/** Per-thread 1:1 messaging (contractor ↔ driver about a delivery). */
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../utils/catchAsync';
import { nowIso, randomId } from '../../utils/helpers';
import { MessageThread } from './message.model';

const postSchema = z.object({
  text: z.string({ error: 'Message text is required' }).trim().min(1, 'Message text is required').max(4000),
  sender: z.enum(['user', 'peer']).catch('user'),
  peer: z.string().trim().max(120).optional(),
});

const threadId = (req: Request) => String(req.params.threadId).slice(0, 128);

/** Find or create the thread atomically (no duplicate on concurrent first access). */
const getOrCreate = async (id: string, peer?: string) =>
  (await MessageThread.findOneAndUpdate(
    { threadId: id },
    { $setOnInsert: { threadId: id, peer: peer || 'Contact', messages: [], updatedAt: nowIso() } },
    { upsert: true, returnDocument: 'after' },
  ))!;

const router = Router();
router.use(auth());

router.get(
  '/:threadId',
  catchAsync(async (req: Request, res: Response) => {
    const peer = typeof req.query.peer === 'string' ? req.query.peer.slice(0, 120) : undefined;
    res.json((await getOrCreate(threadId(req), peer)).toJSON());
  }),
);

router.post(
  '/:threadId',
  validateRequest({ body: postSchema }),
  catchAsync(async (req: Request, res: Response) => {
    const { text, sender, peer } = req.body;
    await getOrCreate(threadId(req), peer);
    const t = await MessageThread.findOneAndUpdate(
      { threadId: threadId(req) },
      {
        $push: { messages: { id: randomId('m'), sender, text, at: nowIso() } },
        $set: { updatedAt: nowIso() },
      },
      { returnDocument: 'after' },
    );
    res.status(201).json(t!.toJSON());
  }),
);

export const MessageRoutes = router;
