import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

/** 1:1 thread between a contractor and a driver about a delivery/order. */
const messageThreadSchema = new Schema(
  {
    threadId: { type: String, required: true, unique: true, index: true },
    peer: String,
    messages: { type: Schema.Types.Mixed, default: [] }, // { id, sender, text, at }[]
    updatedAt: { type: String, default: null },
  },
  schemaOptions(),
);
export const MessageThread = model('MessageThread', messageThreadSchema);
