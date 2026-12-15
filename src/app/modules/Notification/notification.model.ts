import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

/** One row per recipient, so read/unread state is per user. */
const notificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    category: String,
    title: String,
    message: String,
    time: String,
    read: { type: Boolean, default: false },
    targetType: String,
    targetId: String,
  },
  schemaOptions('userId'),
);
notificationSchema.index({ userId: 1, created: -1 });
export const Notification = model('Notification', notificationSchema);
