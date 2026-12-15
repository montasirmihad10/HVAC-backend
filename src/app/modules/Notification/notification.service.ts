import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { Notification } from './notification.model';

const FEED_LIMIT = 200;

export const NotificationService = {
  async list(userId: string) {
    const rows = await Notification.find({ userId }).sort({ created: -1 }).limit(FEED_LIMIT);
    return rows.map((n) => n.toJSON());
  },

  async markRead(userId: string, id: string) {
    const n = await Notification.findOneAndUpdate(
      { id, userId },
      { $set: { read: true } },
      { returnDocument: 'after' },
    );
    if (!n) throw new AppError(httpStatus.NOT_FOUND, 'Notification not found');
    return n.toJSON();
  },

  async markAllRead(userId: string) {
    await Notification.updateMany({ userId, read: false }, { $set: { read: true } });
    return NotificationService.list(userId);
  },
};
