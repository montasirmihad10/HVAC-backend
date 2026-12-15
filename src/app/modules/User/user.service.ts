import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { User } from './user.model';

export const DEFAULT_NOTIFICATION_PREFS = {
  orderUpdates: true,
  quoteUpdates: true,
  deliveryUpdates: true,
  etaUpdates: true,
  promotions: false,
  channelPush: true,
  channelEmail: true,
  channelSms: false,
};

const getUser = async (userId: string) => {
  const user = await User.findOne({ id: userId });
  if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  return user;
};

export const UserService = {
  getProfile: async (userId: string) => (await getUser(userId)).toJSON(),

  async updateProfile(userId: string, patch: Record<string, unknown>) {
    const user = await User.findOneAndUpdate({ id: userId }, { $set: patch }, { returnDocument: 'after' });
    if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
    return user.toJSON();
  },

  async getNotificationPreferences(userId: string) {
    return (await getUser(userId)).notificationPreferences ?? DEFAULT_NOTIFICATION_PREFS;
  },

  async updateNotificationPreferences(userId: string, prefs: Record<string, boolean>) {
    const user = await getUser(userId);
    const merged = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPreferences ?? {}), ...prefs };
    user.notificationPreferences = merged;
    user.markModified('notificationPreferences');
    await user.save();
    return merged;
  },
};
