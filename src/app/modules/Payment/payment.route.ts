import { Router, type Request, type Response } from 'express';
import httpStatus from 'http-status';
import { z } from 'zod';

import AppError from '../../errors/AppError';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import catchAsync from '../../utils/catchAsync';
import { publishableKey, stripe, stripeEnabled, toCents } from '../../utils/stripe';

const createIntentSchema = z.object({
  amount: z
    .number({ error: 'A valid amount is required' })
    .positive('A valid amount is required')
    .max(1_000_000),
  currency: z.string().length(3).default('usd'),
  description: z.string().max(500).optional(),
  metadata: z.record(z.string(), z.string().max(500)).optional(),
});

const router = Router();

/** GET /payments/config — publishable key + whether Stripe is enabled (public). */
router.get('/config', (_req: Request, res: Response) => {
  res.json({ enabled: stripeEnabled, publishableKey });
});

/**
 * POST /payments/create-intent — `amount` in dollars. Returns a client_secret
 * for the Stripe SDK (the client collects the card and confirms the intent).
 */
router.post(
  '/create-intent',
  auth(),
  validateRequest({ body: createIntentSchema }),
  catchAsync(async (req: Request, res: Response) => {
    if (!stripe) throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Payments are not configured');
    const { amount, currency, description, metadata } = req.body;
    const intent = await stripe.paymentIntents.create({
      amount: toCents(amount),
      currency,
      description,
      automatic_payment_methods: { enabled: true },
      metadata: { ...(metadata ?? {}), userId: req.user!.userId },
    });
    res.json({ id: intent.id, clientSecret: intent.client_secret, publishableKey });
  }),
);

export const PaymentRoutes = router;
