import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import config from '../config';
import { logger } from '../../logger/logger';
import { randomId } from '../utils/helpers';
import { FAQ } from '../modules/Support/support.model';
import { DEFAULT_FAQS } from '../modules/Support/support.service';
import { User } from '../modules/User/user.model';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  logger.info(`MongoDB connected (${mongoose.connection.name})`);
}

/**
 * Create the admin account from ADMIN_EMAIL / ADMIN_PASSWORD if it does not
 * exist yet. An existing account is never modified (no password reset on boot).
 */
export async function seedAdmin(): Promise<void> {
  const { email, password } = config.admin;
  if (!email || !password) return;
  const normalized = email.toLowerCase();
  if (await User.exists({ email: normalized })) return;
  if (password.length < 8) {
    logger.warn('[seed] ADMIN_PASSWORD must be at least 8 characters; admin not created');
    return;
  }
  await User.create({
    id: randomId('usr_admin'),
    role: 'admin',
    name: normalized.split('@')[0],
    email: normalized,
    passwordHash: await bcrypt.hash(password, 10),
  });
  logger.info(`[seed] admin account created for ${normalized}`);
}

export async function seedFaqs(): Promise<void> {
  if (await FAQ.exists({})) return;
  await FAQ.insertMany(DEFAULT_FAQS);
  logger.info('[seed] default FAQs created');
}

/** Idempotent seeds that run at every boot. */
export async function seedAll(): Promise<void> {
  await seedAdmin();
  await seedFaqs();
}
