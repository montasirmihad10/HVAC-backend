import { z } from 'zod';

/** Delivery options offered by the app (constants/index.ts → DELIVERY_OPTIONS). */
export const ALLOWED_DELIVERY_FEES = [0, 45, 120];

const orderItem = z.looseObject({
  productId: z.string({ error: 'Each item needs a productId' }).min(1),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(999),
});

export const createOrderSchema = z.looseObject({
  items: z
    .array(orderItem, { error: 'Order must contain at least one item' })
    .min(1, 'Order must contain at least one item')
    .max(100),
  deliveryFee: z.coerce
    .number()
    .default(0)
    .refine((fee) => ALLOWED_DELIVERY_FEES.includes(fee), 'Invalid delivery option'),
  address: z.looseObject({}).optional(),
  contactName: z.string().trim().max(120).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  notes: z.string().max(2000).optional(),
  sitePhotos: z.array(z.string().max(2048)).max(20).optional(),
  payment: z
    .looseObject({
      kind: z.string().optional(),
      brand: z.string().optional(),
      last4: z.string().max(4).optional(),
      label: z.string().optional(),
    })
    .nullish(),
});
