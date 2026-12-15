/**
 * Typed, validated runtime configuration. Every `process.env` read in the app
 * goes through here, so a missing/invalid variable fails fast at boot with a
 * clear message instead of surfacing later as an obscure runtime error.
 */
import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.join(process.cwd(), '.env'), quiet: true });

const csv = (v?: string) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  PUBLIC_URL: optional,

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required (add it to .env)'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  CORS_ORIGINS: optional,
  AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(10),

  ADMIN_EMAIL: optional,
  ADMIN_PASSWORD: optional,

  STRIPE_SECRET_KEY: optional,
  STRIPE_PUBLISHABLE_KEY: optional,

  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: optional,
  SMTP_PASS: optional,
  MAIL_FROM: optional,

  FIREBASE_PROJECT_ID: optional,
  FIREBASE_CLIENT_EMAIL: optional,
  FIREBASE_PRIVATE_KEY: optional,

  SOCKET_REQUIRE_AUTH: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
  process.exit(1);
}
const env = parsed.data;

/** Browser origins always allowed for the admin dashboard (plus CORS_ORIGINS). */
const DEFAULT_ORIGINS = [
  'http://localhost:5273',
  'http://localhost:5173',
  'http://localhost:3000',
  'https://admin.goodrhvacservices.com',
  'https://goodrhvacservices.com',
  'https://api.goodrhvacservices.com',
];

const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  /** Running as a serverless function (Vercel): read-only disk, no long-lived server. */
  serverless: Boolean(process.env.VERCEL),
  port: env.PORT,
  publicUrl: env.PUBLIC_URL,
  mongoUri: env.MONGODB_URI,

  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  },

  cors: {
    origins: [...DEFAULT_ORIGINS, ...csv(env.CORS_ORIGINS)],
    allowAll: env.CORS_ORIGINS === '*',
  },

  admin: {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  },

  stripe: {
    secretKey: env.STRIPE_SECRET_KEY,
    publishableKey: env.STRIPE_PUBLISHABLE_KEY ?? '',
  },

  mail: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM ?? env.SMTP_USER,
    enabled: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
  },

  firebase: {
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey: env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    enabled: Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY),
  },

  rateLimit: {
    authPerMinute: env.AUTH_RATE_LIMIT_PER_MIN,
  },

  socket: {
    requireAuth: env.SOCKET_REQUIRE_AUTH,
  },
} as const;

export default config;
