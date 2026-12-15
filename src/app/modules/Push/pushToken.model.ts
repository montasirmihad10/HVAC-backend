import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

/** A device registered for push: an Expo token (ExponentPushToken[...]) or a raw FCM token. */
const pushTokenSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    role: { type: String, index: true },
    platform: String,
    updatedAt: { type: String, default: null },
  },
  schemaOptions(),
);
export const PushToken = model('PushToken', pushTokenSchema);
