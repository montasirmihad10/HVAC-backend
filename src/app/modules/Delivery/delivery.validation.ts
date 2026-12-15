import { z } from 'zod';

export const DELIVERY_STATUSES = [
  'Assigned',
  'Accepted',
  'En Route',
  'Arrived',
  'Delivered',
  'Issue Reported',
] as const;

export const createDeliverySchema = z.looseObject({
  jobSite: z.string().trim().max(200).optional(),
  notes: z.string().max(2000).optional(),
  priority: z.string().max(40).optional(),
  items: z.array(z.looseObject({})).max(100).optional(),
});

export const statusSchema = z.object({
  status: z.enum(DELIVERY_STATUSES, { error: 'Invalid delivery status' }),
});

export const etaSchema = z.object({
  eta: z.string({ error: 'ETA is required' }).trim().min(1, 'ETA is required').max(100),
  note: z.string().max(2000).optional(),
});

export const proofSchema = z.object({
  recipientName: z
    .string({ error: 'Recipient name is required' })
    .trim()
    .min(1, 'Recipient name is required')
    .max(120),
  notes: z.string().max(2000).optional(),
  photos: z
    .array(z.string().max(2048), { error: 'Add at least one delivery photo' })
    .min(1, 'Add at least one delivery photo')
    .max(20),
  signature: z.string().max(500_000).nullish(),
});

export const issueSchema = z.object({
  type: z
    .string({ error: 'Issue type and notes are required' })
    .trim()
    .min(1, 'Issue type and notes are required')
    .max(80),
  notes: z
    .string({ error: 'Issue type and notes are required' })
    .trim()
    .min(1, 'Issue type and notes are required')
    .max(2000),
  photos: z.array(z.string().max(2048)).max(20).optional(),
});
