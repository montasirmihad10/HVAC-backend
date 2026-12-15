import httpStatus from 'http-status';
import type { z } from 'zod';

import AppError from '../../errors/AppError';
import { logActivity } from '../../utils/activity';
import { formatDate } from '../../utils/domain';
import { notify } from '../../utils/notify';
import { getPageParams, pageResult } from '../../utils/paginate';
import { nextId } from '../../utils/sequence';
import { User } from '../User/user.model';
import { Quote } from './quote.model';
import type { submitQuoteSchema } from './quote.validation';

export const QuoteService = {
  async list(userId: string, query: Record<string, unknown>) {
    const paging = getPageParams(query);
    const status = query.status ? String(query.status) : '';
    const filter: Record<string, unknown> = { userId };
    if (status && status !== 'all') filter.status = { $in: status.split(',') };
    const [docs, total] = await Promise.all([
      Quote.find(filter).sort({ created: -1 }).skip(paging.skip).limit(paging.limit),
      Quote.countDocuments(filter),
    ]);
    return pageResult(
      docs.map((d) => d.toJSON()),
      total,
      paging,
    );
  },

  async get(userId: string, id: string) {
    const q = await Quote.findOne({ id, userId });
    if (!q) throw new AppError(httpStatus.NOT_FOUND, 'Quote not found');
    return q.toJSON();
  },

  async submit(userId: string, input: z.infer<typeof submitQuoteSchema>) {
    const user = await User.findOne({ id: userId }).lean();
    const id = await nextId('Q-', 2090);
    const now = formatDate(new Date());
    const company = user?.company || user?.name || 'Contractor';

    const created = await Quote.create({
      id,
      userId,
      contractorName: user?.name ?? 'Contractor Contact',
      company,
      equipmentType: input.systemType,
      brandPreference: input.brandPreference,
      quantity: input.quantity,
      jobSite: input.jobSite,
      neededBy: input.neededBy || input.urgency || '',
      notes: input.notes,
      systemType: input.systemType,
      tonnage: input.tonnage,
      furnaceBtu: input.furnaceBtu,
      coilWidth: input.coilWidth,
      efficiencyFuel: input.efficiencyFuel,
      needDelivery: input.needDelivery,
      deliveryType: input.deliveryType,
      urgency: input.urgency,
      attachments: input.attachments.length,
      attachmentUrls: input.attachments,
      submittedAt: now,
      updatedAt: now,
      status: 'Pending',
    });

    await logActivity({
      actor: company,
      action: 'submitted pricing request',
      target: `Quote #${id} (${input.systemType})`,
      kind: 'quote',
    });
    await notify({
      category: 'Quote',
      title: 'Quote request submitted',
      message: `Quote ${id} for ${input.systemType} is under review.`,
      targetType: 'quote',
      targetId: id,
      userIds: [userId],
    });
    return created.toJSON();
  },

  /** Only an Approved quote can be accepted (atomic status transition). */
  async accept(userId: string, id: string) {
    const q = await Quote.findOneAndUpdate(
      { id, userId, status: 'Approved' },
      { $set: { status: 'Accepted', updatedAt: formatDate(new Date()) } },
      { returnDocument: 'after' },
    );
    if (q) return q.toJSON();
    if (await Quote.exists({ id, userId })) {
      throw new AppError(httpStatus.CONFLICT, 'Only approved quotes can be accepted');
    }
    throw new AppError(httpStatus.NOT_FOUND, 'Quote not found');
  },
};
