import { z } from 'zod';

import { nowIso, randomId } from '../../../utils/helpers';
import { notify } from '../../../utils/notify';
import { PushToken } from '../../Push/pushToken.model';
import { AdminNotification } from '../admin.model';
import { rolesForAudience } from './broadcast.utils';

export const broadcastSchema = z.object({
  id: z.string().max(80).optional(),
  title: z.string({ error: 'Title is required' }).trim().min(1, 'Title is required').max(200),
  body: z.string().trim().max(2000).default(''),
  audience: z.string().max(80).default('All users'),
  priority: z.enum(['normal', 'high']).catch('normal'),
  status: z.enum(['sent', 'scheduled']).catch('sent'),
  at: z.string().max(40).optional(),
});

export const BroadcastService = {
  async list() {
    return (await AdminNotification.find().sort({ at: -1 })).map((n) => n.toJSON());
  },

  /** Save a broadcast; a 'sent' one is delivered to the app feed + push right away. */
  async create(input: z.infer<typeof broadcastSchema>) {
    const roles = rolesForAudience(input.audience);
    const id = input.id ?? randomId('n');
    const reach = await PushToken.countDocuments(
      roles ? { role: { $in: roles } } : { role: { $ne: 'admin' } },
    );
    const doc = await AdminNotification.findOneAndUpdate(
      { id },
      { $set: { ...input, id, at: input.at ?? nowIso(), reach } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
    if (doc!.status === 'sent') {
      await notify({ category: 'System', title: input.title, message: input.body, roles });
    }
    return doc!.toJSON();
  },

  async remove(id: string) {
    await AdminNotification.deleteOne({ id });
    return { id };
  },
};
