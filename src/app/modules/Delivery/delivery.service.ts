import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import type { JwtPayload } from '../../interface/global';
import { makeDeliveryTimeline, makeOrderTimeline, type DeliveryStatus } from '../../utils/domain';
import { notify } from '../../utils/notify';
import { Order } from '../Order/order.model';
import { User } from '../User/user.model';
import { Delivery } from './delivery.model';

type D = Record<string, any>;

const ACTIVE = ['Assigned', 'Accepted', 'En Route', 'Arrived'];
const OPEN = { driverId: null, status: { $in: ['Available', 'Unassigned'] } };

const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Delivery not found');

const driverName = async (userId: string) =>
  (await User.findOne({ id: userId }, { name: 1 }).lean())?.name ?? 'Driver';

/** A delivery the calling driver is working on (assigned to them). */
async function ownDelivery(driver: JwtPayload, id: string) {
  const d = await Delivery.findOne({ id, driverId: driver.userId });
  if (!d) throw notFound();
  return d;
}

/** Mirror delivery progress onto the linked contractor order. */
async function syncOrder(d: D) {
  const order = await Order.findOne({ id: d.orderId });
  if (!order) return;
  if (d.status === 'En Route' || d.status === 'Arrived') {
    order.set({ status: 'Out for Delivery', timeline: makeOrderTimeline('Out for Delivery') });
    if (d.eta) order.set('eta', `Today · ${d.eta}`);
  } else if (d.status === 'Delivered') {
    order.set({
      status: 'Delivered',
      timeline: makeOrderTimeline('Delivered'),
      eta: d.completedAt ? `Delivered · ${d.completedAt}` : 'Delivered',
    });
    if (d.proofOfDelivery) order.set('proofOfDelivery', d.proofOfDelivery);
  } else {
    return;
  }
  order.markModified('timeline');
  await order.save();
}

/** Tell the contractor who owns the order. */
const notifyContractor = (d: D, category: string, title: string, message: string) =>
  notify({
    category,
    title,
    message,
    targetType: 'order',
    targetId: d.orderId,
    userIds: [d.contractorId],
  });

export const DeliveryService = {
  async list(user: JwtPayload, scope: string) {
    if (user.role === 'contractor') {
      return (await Delivery.find({ contractorId: user.userId }).sort({ created: -1 })).map((d) =>
        d.toJSON(),
      );
    }
    const mine = { driverId: user.userId };
    const filter =
      scope === 'available'
        ? OPEN
        : scope === 'today'
          ? { ...mine, status: { $in: ACTIVE } }
          : scope === 'history'
            ? { ...mine, status: { $nin: [...ACTIVE, 'Available', 'Unassigned'] } }
            : { $or: [OPEN, mine] };
    return (await Delivery.find(filter).sort({ created: -1 })).map((d) => d.toJSON());
  },

  async get(user: JwtPayload, id: string) {
    const filter =
      user.role === 'contractor'
        ? { id, contractorId: user.userId }
        : { id, $or: [OPEN, { driverId: user.userId }] };
    const d = await Delivery.findOne(filter);
    if (!d) throw notFound();
    return d.toJSON();
  },

  /** A driver logs an ad-hoc delivery they are doing themself. */
  async create(driver: JwtPayload, input: D) {
    const name = await driverName(driver.userId);
    const id = `DEL-${Date.now().toString().slice(-6)}`;
    const d = await Delivery.create({
      id,
      orderId: input.orderId || `ORD-${id}`,
      status: 'Assigned',
      priority: input.priority || 'Normal',
      company: input.company || 'GOODR Logistics',
      contractorName: input.contactName || name,
      contactPhone: input.contactPhone || '',
      jobSite: input.jobSite || input.address?.label || 'Custom Job Site',
      address: input.address ?? { label: 'Job Site', line1: input.dropoff || '' },
      timeWindow: input.timeWindow || 'Morning (8AM-12PM)',
      scheduledDate: input.preferredDate || new Date().toLocaleDateString(),
      eta: null,
      instructions: input.notes || '',
      items: input.items ?? [],
      notes: input.notes || '',
      timeline: makeDeliveryTimeline('Assigned'),
      driverId: driver.userId,
      driverName: name,
    });
    return d.toJSON();
  },

  /** Claim an open delivery. Atomic: two drivers can't claim the same job. */
  async claim(driver: JwtPayload, id: string) {
    const name = await driverName(driver.userId);
    const d = await Delivery.findOneAndUpdate(
      { id, ...OPEN },
      {
        $set: {
          driverId: driver.userId,
          driverName: name,
          status: 'Assigned',
          timeline: makeDeliveryTimeline('Assigned'),
        },
      },
      { returnDocument: 'after' },
    );
    if (!d) {
      if (await Delivery.exists({ id }))
        throw new AppError(httpStatus.CONFLICT, 'This delivery was already claimed');
      throw notFound();
    }

    const driverDoc = await User.findOne({ id: driver.userId }, { phone: 1, vehicle: 1, rating: 1 }).lean();
    await Order.updateOne(
      { id: d.orderId },
      {
        $set: {
          status: 'Confirmed',
          timeline: makeOrderTimeline('Confirmed'),
          driver: {
            id: driver.userId,
            name,
            phone: driverDoc?.phone ?? '',
            vehicle: driverDoc?.vehicle ?? '',
            rating: driverDoc?.rating,
          },
        },
      },
    );

    await notify({
      category: 'Delivery',
      title: 'Delivery claimed',
      message: `You claimed delivery #${d.id}.`,
      targetType: 'delivery',
      targetId: d.id,
      userIds: [driver.userId],
    });
    await notifyContractor(
      d.toJSON(),
      'Driver',
      'Driver assigned',
      `${name} will deliver order #${d.orderId}.`,
    );
    return d.toJSON();
  },

  async updateStatus(driver: JwtPayload, id: string, status: DeliveryStatus) {
    const d = await ownDelivery(driver, id);
    d.set({ status, timeline: makeDeliveryTimeline(status) });
    if (status === 'Delivered') d.set('completedAt', new Date().toLocaleString());
    await d.save();
    const json = d.toJSON();
    await syncOrder(json);

    if (status === 'Delivered') {
      await User.updateOne({ id: driver.userId }, { $inc: { completedDeliveries: 1 } });
    }
    const progress: Record<string, string> = {
      'En Route': 'is out for delivery',
      Arrived: 'has arrived at the job site',
      Delivered: 'has been delivered',
    };
    if (progress[status]) {
      await notifyContractor(
        json,
        status === 'Delivered' ? 'Delivery' : 'Driver',
        status === 'Delivered' ? 'Order delivered' : 'Delivery update',
        `Order #${json.orderId} ${progress[status]}.`,
      );
    }
    return json;
  },

  async updateEta(driver: JwtPayload, id: string, eta: string, note?: string) {
    const d = await ownDelivery(driver, id);
    let status = (d.status ?? 'Assigned') as DeliveryStatus;
    if (status === 'Assigned' || status === 'Accepted') status = 'En Route';
    d.set({ eta, status, timeline: makeDeliveryTimeline(status) });
    if (note) d.set('notes', note);
    await d.save();
    const json = d.toJSON();
    await syncOrder(json);
    await notifyContractor(json, 'ETA', 'ETA updated', `Order #${json.orderId} ETA updated to ${eta}.`);
    return json;
  },

  async submitProof(driver: JwtPayload, id: string, input: D) {
    const d = await ownDelivery(driver, id);
    const signedAt = new Date().toLocaleString();
    d.set({
      proofOfDelivery: {
        photos: input.photos,
        recipientName: input.recipientName,
        notes: input.notes,
        signedAt,
        signature: input.signature ?? null,
      },
      status: 'Delivered',
      completedAt: signedAt,
      timeline: makeDeliveryTimeline('Delivered'),
    });
    await d.save();
    const json = d.toJSON();
    await syncOrder(json);
    await User.updateOne({ id: driver.userId }, { $inc: { completedDeliveries: 1 } });
    await notifyContractor(
      json,
      'Delivery',
      'Order delivered',
      `Order #${json.orderId} was delivered with photo proof.`,
    );
    return json;
  },

  async reportIssue(driver: JwtPayload, id: string, input: D) {
    const d = await ownDelivery(driver, id);
    d.set({
      issue: {
        type: input.type,
        notes: input.notes,
        photos: input.photos ?? [],
        reportedAt: new Date().toLocaleString(),
      },
      status: 'Issue Reported',
      timeline: makeDeliveryTimeline('Issue Reported'),
    });
    await d.save();
    const json = d.toJSON();
    await notifyContractor(
      json,
      'Delivery',
      'Delivery issue reported',
      `An issue was reported on order #${json.orderId}: ${input.type}.`,
    );
    return json;
  },
};
