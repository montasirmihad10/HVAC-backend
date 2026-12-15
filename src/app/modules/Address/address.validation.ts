import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max);

export const saveAddressSchema = z
  .object({
    label: text(120),
    line1: text(300),
    city: text(120),
    state: text(60),
    zip: text(20),
    contactName: text(120),
    contactPhone: text(40),
    isDefault: z.boolean(),
  })
  .partial();
