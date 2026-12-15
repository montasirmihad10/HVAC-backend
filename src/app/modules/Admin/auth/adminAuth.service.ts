import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import { createToken } from '../../../utils/jwt';
import { User } from '../../User/user.model';

const ADMIN_ROLE_LABEL = 'Operations Admin';

const nameFromEmail = (email: string) =>
  (email.split('@')[0] ?? 'admin').replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Admin';

const profile = (u: { name?: string | null; email: string }) => ({
  name: u.name || nameFromEmail(u.email),
  email: u.email,
  role: ADMIN_ROLE_LABEL,
});

export const AdminAuthService = {
  /** Only an existing admin account with a matching password can sign in. */
  async login(email: string, password: string) {
    const user = await User.findOne({ email, role: 'admin' });
    const ok = Boolean(user?.passwordHash) && (await bcrypt.compare(password, user!.passwordHash!));
    if (!user || !ok) throw new AppError(httpStatus.UNAUTHORIZED, 'Incorrect email or password');
    const token = createToken({ userId: user.id, email: user.email, role: 'admin' });
    return { token, user: profile(user) };
  },

  async me(userId: string) {
    const user = await User.findOne({ id: userId, role: 'admin' }).lean();
    if (!user) throw new AppError(httpStatus.NOT_FOUND, 'Admin not found');
    return profile(user);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await User.findOne({ id: userId, role: 'admin' });
    if (!user?.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
  },
};
