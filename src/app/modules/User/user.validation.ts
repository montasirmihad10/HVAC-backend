import { z } from 'zod';

/** Only these profile fields can be changed by the user themself. */
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    phone: z.string().trim().max(40),
    avatar: z.string().max(2048),
    company: z.string().trim().max(160),
    businessType: z.string().trim().max(80),
    address: z.string().trim().max(300),
    vehicle: z.string().trim().max(120),
    driverStatus: z.string().trim().max(40),
  })
  .partial();

export const notificationPreferencesSchema = z
  .object({
    orderUpdates: z.boolean(),
    quoteUpdates: z.boolean(),
    deliveryUpdates: z.boolean(),
    etaUpdates: z.boolean(),
    promotions: z.boolean(),
    channelPush: z.boolean(),
    channelEmail: z.boolean(),
    channelSms: z.boolean(),
  })
  .partial();
