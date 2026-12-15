import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max).optional();

export const submitQuoteSchema = z.object({
  systemType: z
    .string({ error: 'System type is required' })
    .trim()
    .min(1, 'System type is required')
    .max(120),
  brandPreference: text(120),
  quantity: z.coerce.number().int().min(1).max(999).catch(1),
  jobSite: text(300),
  neededBy: text(120),
  notes: text(4000),
  tonnage: text(60),
  furnaceBtu: text(60),
  coilWidth: text(60),
  efficiencyFuel: text(120),
  needDelivery: text(60),
  deliveryType: text(60),
  urgency: text(60),
  attachments: z.array(z.string().max(2048)).max(20).catch([]),
});
