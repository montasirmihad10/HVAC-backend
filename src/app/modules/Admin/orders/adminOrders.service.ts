/** Admin view of contractor orders (+ their deliveries) and pricing requests. */
import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import {
  ADMIN_STATUS_TO_CANONICAL,
  PR_STATUS_TO_QUOTE,
  orderToAdmin,
  quoteToPricingRequest,
} from '../../../utils/adapters';
import { formatDate, makeDeliveryTimeline, makeOrderTimeline } from '../../../utils/domain';
import { notify } from '../../../utils/notify';
import { Delivery } from '../../Delivery/delivery.model';
import { Order } from '../../Order/order.model';
import { Quote } from '../../Quote/quote.model';
import { User } from '../../User/user.model';
import { Driver } from '../admin.model';

type Any = Record<string, any>;

/** Contractor-facing phrase for an admin order status. */
const STATUS_PHRASE: Record<string, string> = {
  new: 'received',
  assigned: 'confirmed & scheduled',
  picked_up: 'being prepared',
  in_transit: 'out for delivery',
  delivered: 'delivered',
  completed: 'completed',
  delayed: 'delayed',
  cancelled: 'cancelled',
};

/** Resolve a driver by id: an app driver account first, then the admin roster. */
async function findDriver(driverId: string) {
  const user = await User.findOne({ id: driverId, role: 'driver' }).lean();
  if (user) {
    return {
      id: user.id,
      name: user.name ?? 'Driver',
      phone: user.phone ?? '',
      vehicle: user.vehicle ?? '',
      rating: user.rating,
      isAppUser: true,
    };
  }
  const roster = await Driver.findOne({ id: driverId }).lean();
  if (!roster) return null;
  return {
    id: roster.id,
    name: roster.name ?? 'Driver',
    phone: roster.phone ?? '',
    vehicle: roster.vehicle ?? '',
    rating: roster.onTimeRate ? roster.onTimeRate / 20 : undefined,
    isAppUser: false,
  };
}

export const AdminOrdersService = {
  async listOrders() {
    const [orders, deliveries] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).lean(),
      Delivery.find({}, { _id: 0 }).lean(),
    ]);
    const byOrderId = new Map(deliveries.map((d) => [d.orderId, d]));
    return orders.map((o) => orderToAdmin(o, byOrderId.get(o.id)));
  },

  async getOrder(id: string) {
    const [order, delivery] = await Promise.all([
      Order.findOne({ id }).lean(),
      Delivery.findOne({ orderId: id }).lean(),
    ]);
    if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
    return orderToAdmin(order, delivery);
  },

  async updateOrder(id: string, patch: Any) {
    const order = await Order.findOne({ id });
    if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
    const delivery = await Delivery.findOne({ orderId: id });

    if ('adminNotes' in patch) order.set('notes', String(patch.adminNotes ?? ''));
    if ('eta' in patch) {
      order.set('eta', patch.eta);
      delivery?.set('eta', patch.eta);
    }

    // Driver assignment: written to both the order and its delivery, so the
    // driver actually sees the job in their app.
    let assigned: Awaited<ReturnType<typeof findDriver>> = null;
    if (patch.driverId) {
      assigned = await findDriver(String(patch.driverId));
      if (!assigned) throw new AppError(httpStatus.BAD_REQUEST, 'Driver not found');
      const { isAppUser: _ignored, ...driver } = assigned;
      order.set('driver', { ...driver, name: patch.driver || driver.name });
      if (delivery) {
        delivery.set({ driverId: assigned.id, driverName: assigned.name });
        if (['Available', 'Unassigned'].includes(delivery.status ?? '')) {
          delivery.set({ status: 'Assigned', timeline: makeDeliveryTimeline('Assigned') });
        }
      }
    }

    if ('status' in patch) {
      const map = ADMIN_STATUS_TO_CANONICAL[patch.status];
      if (!map) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid order status');
      if (map.order) order.set({ status: map.order, timeline: makeOrderTimeline(map.order as never) });
      if (map.delivery && delivery) {
        delivery.set({ status: map.delivery, timeline: makeDeliveryTimeline(map.delivery as never) });
        if (map.delivery === 'Delivered') delivery.set('completedAt', new Date().toLocaleString());
      }
      if (patch.status === 'cancelled') order.set('eta', null);
    }

    order.markModified('timeline');
    await order.save();
    if (delivery) await delivery.save();

    if (assigned?.isAppUser) {
      await notify({
        category: 'Delivery',
        title: 'New delivery assignment',
        message: `You've been assigned delivery #${order.id}.`,
        targetType: 'delivery',
        targetId: delivery?.id ?? order.id,
        userIds: [assigned.id],
      });
    }
    if ('status' in patch && STATUS_PHRASE[patch.status]) {
      await notify({
        category: 'Order',
        title: 'Order update',
        message: `Order #${order.id} is now ${STATUS_PHRASE[patch.status]}.`,
        targetType: 'order',
        targetId: order.id,
        userIds: [order.userId],
      });
    }

    return orderToAdmin(order.toJSON(), delivery?.toJSON());
  },

  async listPricingRequests() {
    return (await Quote.find().sort({ created: -1 }).lean()).map(quoteToPricingRequest);
  },

  async updatePricingRequest(id: string, patch: Any) {
    const quote = await Quote.findOne({ id });
    if (!quote) throw new AppError(httpStatus.NOT_FOUND, 'Pricing request not found');

    if ('status' in patch) {
      const status = PR_STATUS_TO_QUOTE[patch.status];
      if (!status) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid pricing request status');
      quote.set('status', status);
    }
    if ('adminNotes' in patch) quote.set('supplierResponse', patch.adminNotes);
    if ('quotedPrice' in patch) {
      const price = patch.quotedPrice === null ? null : Number(patch.quotedPrice);
      if (price !== null && (!Number.isFinite(price) || price < 0)) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Quoted price must be a positive number');
      }
      quote.set('quotedPrice', price);
    }
    quote.set('updatedAt', formatDate(new Date()));
    await quote.save();

    if (patch.status === 'quoted' || patch.status === 'approved') {
      await notify({
        category: 'Quote',
        title: 'Your quote is ready',
        message: `Quote ${quote.id} has been ${patch.status === 'approved' ? 'approved' : 'quoted'}.`,
        targetType: 'quote',
        targetId: quote.id,
        userIds: [quote.userId],
      });
    }
    return quoteToPricingRequest(quote.toJSON());
  },
};
