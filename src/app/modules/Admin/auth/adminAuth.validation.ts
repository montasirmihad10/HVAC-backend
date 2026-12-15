import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z
    .string({ error: 'Enter a valid email address' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address'),
  password: z
    .string({ error: 'Password must be at least 6 characters' })
    .min(6, 'Password must be at least 6 characters'),
});

export const adminForgotSchema = z.object({
  email: z.string({ error: 'Enter a valid email address' }).trim().email('Enter a valid email address'),
});

export const adminChangePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Current password is required' }).min(1, 'Current password is required'),
  newPassword: z.string().min(10, 'New password must be at least 10 characters').max(128),
});
