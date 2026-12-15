import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import type { JwtPayload } from '../../interface/global';
import { logActivity } from '../../utils/activity';
import { formatDate, makeDeliveryTimeline, makeOrderTimeline } from '../../utils/domain';
import { nowIso } from '../../utils/helpers';
import { notify } from '../../utils/notify';
import { getPageParams, pageResult } from '../../utils/paginate';
import { nextId } from '../../utils/sequence';
import { chargeCard, stripeEnabled } from '../../utils/stripe';
import { Product } from '../Catalog/catalog.model';
import { Delivery } from '../Delivery/delivery.model';
import { User } from '../User/user.model';
import { Order } from './order.model';

type O = Record<string, any>;

/** Orders a user may see: contractors their own, drivers the ones assigned to them. */
export const orderScope = (user: JwtPayload) =>
  user.role === 'driver' ? { 'driver.id': user.userId } : { userId: user.userId };

/** Fill missing item images from the catalog — one query for any number of orders. */
async function withImages(orders: O[]): Promise<O[]> {
  const ids = new Set<string>();
  for (const o of orders) for (const i of o.items ?? []) if (!i.image && i.productId) ids.add(i.productId);
  if (!ids.size) return orders;
  const products = await Product.find({ id: { $in: [...ids] } }, { id: 1, image: 1 }).lean();
  const imageById = new Map(products.map((p) => [p.id, p.image]));
  return orders.map((o) => ({
    ...o,
    items: (o.items ?? []).map((i: O) => (i.image ? i : { ...i, image: imageById.get(i.productId) })),
  }));
}

/** Price every line from the catalog; the client's unitPrice is never trusted. */
async function priceItems(items: { productId: string; quantity: number }[]) {
  const products = await Product.find({ id: { $in: items.map((i) => i.productId) } }).lean();
  const byId = new Map(products.map((p) => [p.id, p]));
  return items.map((item) => {
    const p = byId.get(item.productId);
    if (!p || p.active === false) {
      throw new AppError(httpStatus.BAD_REQUEST, `Product ${item.productId} is not available`);
    }
    if (p.price === null || p.price === undefined) {
      throw new AppError(httpStatus.BAD_REQUEST, `${p.name} is quote-only. Please request a quote.`);
    }
    return {
      productId: p.id,
      name: p.name,
      brand: p.brand,
      model: p.model,
      quantity: item.quantity,
      unitPrice: p.price,
      image: p.image,
    };
  });
}

export const OrderService = {
  async listOrders(user: JwtPayload, query: Record<string, unknown>) {
    const { status, search } = query as Record<string, string | undefined>;
    const paging = getPageParams(query);
    const filter: O = { ...orderScope(user) };
    if (status && status !== 'All') filter.status = status;
    if (search) {
      const rx = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      filter.$or = [{ id: rx }, { 'address.label': rx }];
    }
    const [docs, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
      Order.countDocuments(filter),
    ]);
    const items = await withImages(docs.map((d) => d.toJSON()));
    return pageResult(items, total, paging);
  },

  async getOrder(user: JwtPayload, id: string) {
    const order = await Order.findOne({ id, ...orderScope(user) });
    if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
    const [enriched] = await withImages([order.toJSON()]);
    return enriched;
  },

  async createOrder(actor: JwtPayload, input: O) {
    const user = await User.findOne({ id: actor.userId }).lean();
    const items = await priceItems(input.items);
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const deliveryFee = Number(input.deliveryFee ?? 0);
    const total = subtotal + deliveryFee;
    const id = await nextId('MH-', 1060);
    const isDriver = actor.role === 'driver';
    const company = user?.company || user?.name || input.contactName || 'Contractor';

    // Card checkout charges first; a decline throws and no order is created.
    let stripePaymentIntentId: string | null = null;
    const paidByCard = input.payment?.kind === 'card';
    if (paidByCard && stripeEnabled && total > 0) {
      const charge = await chargeCard({
        amountDollars: total,
        description: `Order ${id}`,
        brand: input.payment.brand,
        metadata: { orderId: id, userId: actor.userId },
      });
      stripePaymentIntentId = charge.id;
    }

    const created = await Order.create({
      id,
      userId: isDriver ? null : actor.userId,
      company,
      createdAt: nowIso(),
      status: 'Pending',
      items,
      subtotal,
      deliveryFee,
      total,
      address: input.address,
      contactName: input.contactName || user?.name || 'Contact',
      contactPhone: input.contactPhone || user?.phone || '',
      preferredDate: input.preferredDate,
      timeWindow: input.timeWindow,
      notes: input.notes,
      liftgate: Boolean(input.liftgate),
      sitePhotos: input.sitePhotos ?? [],
      driver: isDriver ? { id: actor.userId, name: user?.name ?? 'Driver' } : null,
      eta: null,
      timeline: makeOrderTimeline('Pending', { Pending: formatDate(new Date()) }),
      payment: input.payment
        ? {
            status: paidByCard ? 'Paid' : 'Pending',
            brand: input.payment.brand,
            last4: input.payment.last4,
            method: input.payment.label,
            paidAt: paidByCard ? new Date().toLocaleString() : null,
            stripePaymentIntentId,
          }
        : null,
    });

    await Delivery.create({
      id: `DEL-${id}`,
      orderId: id,
      contractorId: isDriver ? null : actor.userId,
      driverId: isDriver ? actor.userId : null,
      driverName: isDriver ? (user?.name ?? 'Driver') : null,
      status: isDriver ? 'Assigned' : 'Available',
      priority: 'Normal',
      company,
      contractorName: input.contactName || user?.name || 'Job Contact',
      contactPhone: input.contactPhone || user?.phone || '',
      jobSite: input.address?.label || input.address?.line1 || 'Job Site',
      address: input.address,
      timeWindow: input.timeWindow || 'Morning',
      scheduledDate: input.preferredDate || new Date().toLocaleDateString(),
      eta: null,
      instructions: input.notes || '',
      items,
      notes: input.notes || '',
      timeline: makeDeliveryTimeline(isDriver ? 'Assigned' : 'Unassigned'),
    });

    await logActivity({
      actor: company,
      action: 'placed new order',
      target: `Order #${id} ($${total})`,
      kind: 'order',
    });

    await notify({
      category: 'Order',
      title: 'Delivery request submitted',
      message: `Order #${id} was submitted and is awaiting confirmation.`,
      targetType: 'order',
      targetId: id,
      userIds: [actor.userId],
    });

    const [enriched] = await withImages([created.toJSON()]);
    return enriched;
  },
};
