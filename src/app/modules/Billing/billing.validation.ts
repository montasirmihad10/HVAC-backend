import { z } from 'zod';

export const addPaymentMethodSchema = z.object({
  number: z
    .string({ error: 'Card details are required' })
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().min(12, 'Enter a valid card number').max(19, 'Enter a valid card number')),
  holder: z
    .string({ error: 'Card details are required' })
    .trim()
    .min(1, 'Card details are required')
    .max(120),
  expMonth: z.coerce.number().int().min(1).max(12),
  expYear: z.coerce.number().int().min(2000).max(2100),
  isDefault: z.boolean().optional(),
});
