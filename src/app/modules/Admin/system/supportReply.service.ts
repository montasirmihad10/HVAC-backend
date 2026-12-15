import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import { nowIso, truncate } from '../../../utils/helpers';
import { notify } from '../../../utils/notify';
import { chatMessage } from '../../Support/support.service';
import { SupportTicket } from '../../Support/support.model';

/** Admin agent reply on a ticket; the customer gets it in-app + by push. */
export async function replyToTicket(id: string, text: string) {
  const ticket = await SupportTicket.findOneAndUpdate(
    { id },
    {
      $push: { messages: chatMessage('agent', text) },
      $set: { preview: text, at: nowIso(), status: 'pending', unread: false, unreadForUser: true },
    },
    { returnDocument: 'after' },
  );
  if (!ticket) throw new AppError(httpStatus.NOT_FOUND, 'Ticket not found');
  await notify({
    category: 'System',
    title: 'Support replied',
    message: truncate(text, 90),
    userIds: [ticket.userId],
  });
  return ticket.toJSON();
}
