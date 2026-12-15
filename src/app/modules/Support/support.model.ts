import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const Mixed = Schema.Types.Mixed;

const supportTicketSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    from: String,
    role: String, // Contractor | Driver
    subject: String,
    preview: String,
    status: { type: String, default: 'open' }, // open | pending | resolved
    at: String,
    unread: { type: Boolean, default: true }, // unread for admin
    userId: { type: String, index: true, default: null },
    messages: { type: Mixed, default: [] }, // { id, sender: 'user'|'agent'|'system', text, at }[]
    unreadForUser: { type: Boolean, default: false },
  },
  schemaOptions(),
);
export const SupportTicket = model('SupportTicket', supportTicketSchema);

const faqSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    q: String,
    a: String,
    order: { type: Number, default: 0 },
  },
  schemaOptions(),
);
export const FAQ = model('FAQ', faqSchema);
