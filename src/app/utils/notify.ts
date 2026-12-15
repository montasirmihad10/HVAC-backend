/**
 * In-app notification + device push, in one call.
 *
 * Each recipient gets their own feed row (so read state is per user), a live
 * socket event, and a best-effort push. Recipients are explicit `userIds`, or
 * every app user with one of `roles`, or (neither given) every app user.
 */
import { Notification } from '../modules/Notification/notification.model';
import { User } from '../modules/User/user.model';
import { logger } from '../../logger/logger';
import { randomId } from './helpers';
import { pushToUserIds } from './push';
import { emitToUser } from './socket';

export interface NotifyInput {
  category: string;
  title: string;
  message: string;
  targetType?: 'order' | 'quote' | 'delivery';
  targetId?: string;
  userIds?: (string | null | undefined)[];
  roles?: string[];
}

async function resolveRecipients({ userIds, roles }: NotifyInput): Promise<string[]> {
  if (userIds) return [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  const rows = await User.find(
    roles?.length
      ? { role: { $in: roles as ('contractor' | 'driver')[] } }
      : { role: { $ne: 'admin' as const } },
    { id: 1 },
  ).lean();
  return rows.map((r) => r.id);
}

export async function notify(input: NotifyInput): Promise<number> {
  const recipients = await resolveRecipients(input);
  if (!recipients.length) return 0;

  const { category, title, message, targetType, targetId } = input;
  const docs = recipients.map((userId) => ({
    id: randomId('n'),
    userId,
    category,
    title,
    message,
    targetType,
    targetId,
    time: 'Just now',
    read: false,
  }));
  await Notification.insertMany(docs);

  for (const { userId, ...doc } of docs) emitToUser(userId, 'notification', doc);

  // Push runs in the background; it must never delay or fail the request.
  void pushToUserIds(recipients, {
    title,
    body: message,
    data: { category, targetType, targetId },
  }).catch((err) => logger.error('[notify] push failed', err));

  return recipients.length;
}
