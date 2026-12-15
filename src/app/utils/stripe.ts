import Stripe from 'stripe';
import httpStatus from 'http-status';

import config from '../config';
import AppError from '../errors/AppError';

/** Shared Stripe client, or null when STRIPE_SECRET_KEY is not configured. */
export const stripe = config.stripe.secretKey ? new Stripe(config.stripe.secretKey) : null;
export const stripeEnabled = Boolean(stripe);
export const publishableKey = config.stripe.publishableKey;

/** Dollars → integer cents (Stripe amounts use the currency's minor unit). */
export const toCents = (dollars: number) => Math.round(dollars * 100);

/** Map a stored card brand to a Stripe shared *test* PaymentMethod. */
const testPaymentMethodFor = (brand?: string) =>
  ({ mastercard: 'pm_card_mastercard', amex: 'pm_card_amex', discover: 'pm_card_discover' })[brand ?? ''] ??
  'pm_card_visa';

export interface ChargeResult {
  id: string;
  status: string;
  amount: number;
}

/**
 * Create + confirm a PaymentIntent in one call (test mode). Production should
 * collect and confirm the card client-side with the Stripe SDK instead.
 */
export async function chargeCard(opts: {
  amountDollars: number;
  description: string;
  brand?: string;
  metadata?: Record<string, string>;
}): Promise<ChargeResult> {
  if (!stripe) throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Payments are not configured');

  const intent = await stripe.paymentIntents.create({
    amount: toCents(opts.amountDollars),
    currency: 'usd',
    description: opts.description,
    payment_method: testPaymentMethodFor(opts.brand),
    confirm: true,
    automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
    metadata: opts.metadata ?? {},
  });

  if (intent.status !== 'succeeded') {
    throw new AppError(httpStatus.PAYMENT_REQUIRED, `Payment ${intent.status}. Please try another card.`);
  }
  return { id: intent.id, status: intent.status, amount: intent.amount };
}
