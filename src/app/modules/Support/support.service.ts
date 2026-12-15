import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { nowIso, randomId } from '../../utils/helpers';
import { User } from '../User/user.model';
import { FAQ, SupportTicket } from './support.model';

export type ChatSender = 'user' | 'agent' | 'system';
export const chatMessage = (sender: ChatSender, text: string) => ({
  id: randomId('m'),
  sender,
  text,
  at: nowIso(),
});

const WELCOME = 'You’re connected to GOODR live support.';

export const DEFAULT_FAQS = [
  {
    id: 'faq-1',
    q: 'How do I track a delivery?',
    a: 'Open the order from Orders and tap “Track delivery” to see the live status timeline, driver, and ETA.',
    order: 1,
  },
  {
    id: 'faq-2',
    q: 'When should I request a quote instead of ordering?',
    a: 'Rooftop units, boilers, and other special-order equipment are quote-only. Use “Request Quote” on the product or the Quotes tab.',
    order: 2,
  },
  {
    id: 'faq-3',
    q: 'Can I save job site addresses?',
    a: 'Yes — manage saved job sites under Profile → Saved job sites so checkout is one tap.',
    order: 3,
  },
];

/** The caller's single support thread (created on first use, race-safe). */
async function getOrCreateTicket(userId: string) {
  const existing = await SupportTicket.findOne({ userId });
  if (existing) return existing;
  const user = await User.findOne({ id: userId }, { name: 1, role: 1 }).lean();
  const ticket = await SupportTicket.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        id: `st-${userId}`,
        userId,
        from: user?.name ?? 'Customer',
        role: user?.role === 'driver' ? 'Driver' : 'Contractor',
        subject: 'Support conversation',
        preview: WELCOME,
        status: 'open',
        at: nowIso(),
        unread: false,
        unreadForUser: false,
        messages: [
          chatMessage('system', WELCOME),
          chatMessage('agent', 'Hi there! 👋 This is GOODR support. How can we help you today?'),
        ],
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  return ticket!;
}

export const SupportService = {
  async getThread(userId: string) {
    const ticket = await getOrCreateTicket(userId);
    if (ticket.unreadForUser) {
      ticket.unreadForUser = false;
      await ticket.save();
    }
    return ticket.toJSON();
  },

  async sendMessage(userId: string, text: string) {
    await getOrCreateTicket(userId);
    const ticket = await SupportTicket.findOneAndUpdate(
      { userId },
      {
        $push: { messages: chatMessage('user', text) },
        $set: { preview: text, at: nowIso(), status: 'open', unread: true },
      },
      { returnDocument: 'after' },
    );
    if (!ticket) throw new AppError(httpStatus.NOT_FOUND, 'Ticket not found');
    return ticket.toJSON();
  },

  async getFaqs() {
    const faqs = await FAQ.find().sort({ order: 1 });
    return faqs.length ? faqs.map((f) => f.toJSON()) : DEFAULT_FAQS;
  },
};
