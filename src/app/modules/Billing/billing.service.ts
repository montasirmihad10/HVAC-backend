import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import { notify } from '../../utils/notify';
import { nextId } from '../../utils/sequence';
import { chargeCard, stripeEnabled } from '../../utils/stripe';
import { Invoice, PaymentMethod } from './billing.model';

const detectBrand = (digits: string) => {
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^6/.test(digits)) return 'discover';
  return 'card';
};

const listMethods = async (userId: string) =>
  (await PaymentMethod.find({ userId }).sort({ created: 1 })).map((p) => p.toJSON());

export const BillingService = {
  listPaymentMethods: listMethods,

  /** Only brand + last4 are stored; the full number is never persisted. */
  async addPaymentMethod(
    userId: string,
    input: { number: string; holder: string; expMonth: number; expYear: number; isDefault?: boolean },
  ) {
    const isDefault = Boolean(input.isDefault) || !(await PaymentMethod.exists({ userId }));
    if (isDefault) await PaymentMethod.updateMany({ userId }, { $set: { isDefault: false } });
    const created = await PaymentMethod.create({
      id: await nextId('pm-', 100),
      userId,
      brand: detectBrand(input.number),
      last4: input.number.slice(-4),
      expMonth: input.expMonth,
      expYear: input.expYear,
      holder: input.holder,
      isDefault,
    });
    return created.toJSON();
  },

  /** Deleting the default promotes the oldest remaining card. */
  async deletePaymentMethod(userId: string, id: string) {
    const removed = await PaymentMethod.findOneAndDelete({ id, userId });
    if (removed?.isDefault) {
      const next = await PaymentMethod.findOne({ userId }).sort({ created: 1 });
      if (next) await PaymentMethod.updateOne({ _id: next._id }, { $set: { isDefault: true } });
    }
    return { id };
  },

  async setDefaultPaymentMethod(userId: string, id: string) {
    if (!(await PaymentMethod.exists({ id, userId }))) {
      throw new AppError(httpStatus.NOT_FOUND, 'Payment method not found');
    }
    await PaymentMethod.updateMany({ userId, id: { $ne: id } }, { $set: { isDefault: false } });
    await PaymentMethod.updateOne({ userId, id }, { $set: { isDefault: true } });
    return listMethods(userId);
  },

  async listInvoices(userId: string) {
    return (await Invoice.find({ userId }).sort({ created: -1 })).map((i) => i.toJSON());
  },

  async payInvoice(userId: string, id: string) {
    const inv = await Invoice.findOne({ id, userId });
    if (!inv) throw new AppError(httpStatus.NOT_FOUND, 'Invoice not found');
    if (inv.status === 'Paid') return inv.toJSON();

    let stripePaymentIntentId: string | null = null;
    if (stripeEnabled) {
      const card = await PaymentMethod.findOne({ userId, isDefault: true }).lean();
      const charge = await chargeCard({
        amountDollars: inv.amount ?? 0,
        description: `Invoice ${inv.id} — ${inv.description}`,
        brand: card?.brand ?? undefined,
        metadata: { invoiceId: inv.id, orderId: inv.orderId ?? '', userId },
      });
      stripePaymentIntentId = charge.id;
    }

    inv.set({ status: 'Paid', paidAt: new Date().toLocaleDateString(), stripePaymentIntentId });
    await inv.save();

    await notify({
      category: 'System',
      title: 'Payment received',
      message: `Invoice ${inv.id} for ${inv.description} has been paid.`,
      userIds: [userId],
    });
    return inv.toJSON();
  },
};
