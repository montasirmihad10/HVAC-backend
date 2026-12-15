import { z } from 'zod';

const str = (msg: string) => z.string({ error: msg }).trim().min(1, msg);
const email = (msg = 'Enter a valid email address') =>
  z.string({ error: msg }).trim().toLowerCase().email(msg);
const password = (msg = 'Password must be at least 8 characters') =>
  z.string({ error: msg }).min(8, msg).max(128);

export const loginSchema = z.object({
  email: str('Email and password are required'),
  password: str('Email and password are required'),
  role: z.enum(['contractor', 'driver'], { error: 'Select a valid role' }),
});

export const registerSchema = z
  .looseObject({
    role: z.enum(['contractor', 'driver']).catch('contractor'),
    contactName: str('All fields are required'),
    email: z.string({ error: 'All fields are required' }).min(1, 'All fields are required').pipe(email()),
    phone: str('All fields are required'),
    password: z
      .string({ error: 'All fields are required' })
      .min(1, 'All fields are required')
      .pipe(password()),
    company: z.string().trim().optional(),
    vehicle: z.string().trim().optional(),
  })
  .refine((b) => b.role !== 'contractor' || Boolean(b.company), {
    message: 'Company name is required',
    path: ['company'],
  });

export const forgotPasswordSchema = z.object({ email: str('Email is required') });

export const verifyOtpSchema = z.object({
  email: z.string().default(''),
  code: z.coerce.string().default(''),
});

export const resetPasswordSchema = z.object({
  email: z.string().default(''),
  otp: z.coerce.string().default(''),
  newPassword: password(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: password('New password must be at least 8 characters'),
});

export const requestDeleteSchema = z.object({
  email: str('Email is required'),
  password: str('Password is required'),
  reason: z.string().max(2000).optional(),
});
