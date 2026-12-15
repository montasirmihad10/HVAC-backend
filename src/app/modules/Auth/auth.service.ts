import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { logActivity } from '../../utils/activity';
import { sendOtpEmail } from '../../utils/email';
import { randomId } from '../../utils/helpers';
import { createToken } from '../../utils/jwt';
import { AddressModel } from '../Address/address.model';
import { PaymentMethod } from '../Billing/billing.model';
import { Notification } from '../Notification/notification.model';
import { PushToken } from '../Push/pushToken.model';
import { SupportTicket } from '../Support/support.model';
import { User, type UserDocument } from '../User/user.model';
import { isSuspended } from '../../utils/adapters';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

const hashOtp = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

export const findByEmail = (email: string) => User.findOne({ email: email.trim().toLowerCase() });

const invalidCredentials = () => new AppError(httpStatus.UNAUTHORIZED, 'Incorrect email or password');

async function verifyPassword(user: UserDocument | null, password: string) {
  if (!user?.passwordHash) return false;
  return bcrypt.compare(password, user.passwordHash);
}

/**
 * Check an OTP without consuming it. Wrong guesses count; after 5 the code is
 * burned so a 5-digit code can't be brute-forced inside its 10-minute window.
 */
async function checkOtp(user: UserDocument | null, code: string): Promise<boolean> {
  if (!user?.otpCode || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) return false;
  if (user.otpCode === hashOtp(code)) return true;
  user.otpAttempts = (user.otpAttempts ?? 0) + 1;
  if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
    user.otpCode = null;
    user.otpExpiresAt = null;
  }
  await user.save();
  return false;
}

/** Remove the user and their personal data (App Store account-deletion rule). */
/** Delete an account and everything personal tied to it (orders/quotes stay as business records). */
export async function purgeUser(user: UserDocument) {
  const userId = user.id;
  await Promise.all([
    PushToken.deleteMany({ userId }),
    AddressModel.deleteMany({ userId }),
    PaymentMethod.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    SupportTicket.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: user._id });
}

export const AuthService = {
  async login(email: string, password: string, role: string) {
    const user = await findByEmail(email);
    if (!user || user.role !== role) throw invalidCredentials();
    if (!(await verifyPassword(user, password))) throw invalidCredentials();
    if (isSuspended(user)) {
      throw new AppError(httpStatus.FORBIDDEN, 'Your account has been suspended. Please contact GOODR support.').withCode('ACCOUNT_SUSPENDED');
    }
    const token = createToken({ userId: user.id, email: user.email, role: user.role });
    return { token, user: user.toJSON() };
  },

  async register(input: {
    role: 'contractor' | 'driver';
    contactName: string;
    email: string;
    phone: string;
    password: string;
    company?: string;
    vehicle?: string;
  }) {
    if (await findByEmail(input.email)) {
      throw new AppError(httpStatus.CONFLICT, 'An account with that email already exists');
    }
    const { role, contactName, email, phone, company, vehicle } = input;
    await User.create({
      id: randomId('usr'),
      role,
      name: contactName,
      email,
      phone,
      approval: 'Approved',
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      ...(role === 'contractor'
        ? { company, businessType: 'Contractor' }
        : { vehicle: vehicle ?? '', driverStatus: 'Offline', completedDeliveries: 0, rating: 5 }),
    });

    await logActivity({
      actor: contactName,
      action: `registered as a new ${role}`,
      target: role === 'contractor' ? (company ?? '') : vehicle || 'Driver Platform',
      kind: role,
    });

    return { requestId: `REQ-${Date.now().toString().slice(-6)}`, role };
  },

  /** Always succeeds, so the response never reveals whether an email is registered. */
  async forgotPassword(email: string) {
    const user = await findByEmail(email);
    if (!user) return;
    const code = String(crypto.randomInt(10000, 100000));
    user.otpCode = hashOtp(code);
    user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    user.otpAttempts = 0;
    await user.save();
    await sendOtpEmail(user.email, code);
  },

  async verifyOtp(email: string, code: string) {
    if (!(await checkOtp(await findByEmail(email), code))) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid or expired code');
    }
  },

  async resetPassword(email: string, otp: string, newPassword: string) {
    const user = await findByEmail(email);
    if (!user || !(await checkOtp(user, otp))) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid or expired code');
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.otpCode = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.isDemo = false;
    await user.save();
  },

  async me(userId: string) {
    const user = await User.findOne({ id: userId });
    if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
    return user.toJSON();
  },

  async changePassword(userId: string, currentPassword: string | undefined, newPassword: string) {
    const user = await User.findOne({ id: userId });
    if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
    if (user.passwordHash && !(await bcrypt.compare(currentPassword ?? '', user.passwordHash))) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.isDemo = false;
    await user.save();
  },

  /** Web deletion form: the caller must prove they own the account. */
  async requestDelete(email: string, password: string) {
    const user = await findByEmail(email);
    if (!user || user.role === 'admin' || !(await verifyPassword(user, password))) {
      throw invalidCredentials();
    }
    await purgeUser(user);
  },

  async deleteAccount(userId: string) {
    const user = await User.findOne({ id: userId });
    if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
    await purgeUser(user);
  },
};
