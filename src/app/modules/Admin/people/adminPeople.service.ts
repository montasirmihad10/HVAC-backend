/**
 * Contractors and drivers for the admin: app accounts (users) merged with the
 * admin's own roster records, with order/quote/delivery stats computed in one
 * pass (grouped by owner) instead of rescanning every collection per user.
 */
import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import { userToContractor, userToDriver } from '../../../utils/adapters';
import { Delivery } from '../../Delivery/delivery.model';
import { Order } from '../../Order/order.model';
import { Quote } from '../../Quote/quote.model';
import { User } from '../../User/user.model';
import { Contractor, Driver } from '../admin.model';

type Any = Record<string, any>;

const groupBy = <T extends Any>(rows: T[], key: (r: T) => string | null | undefined) => {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
};

const CONTRACTOR_FIELDS = [
  'company',
  'contactName',
  'email',
  'phone',
  'address',
  'city',
  'state',
  'status',
  'businessType',
  'avatarColor',
];
const DRIVER_FIELDS = ['name', 'email', 'phone', 'vehicle', 'plate', 'status', 'zone', 'lat', 'lng'];
const pick = (src: Any, keys: string[]) =>
  Object.fromEntries(keys.filter((k) => k in src).map((k) => [k, src[k]]));

async function contractorView(userId: string) {
  const [user, orders, quotes] = await Promise.all([
    User.findOne({ id: userId }).lean(),
    Order.find({ userId }).lean(),
    Quote.find({ userId }).lean(),
  ]);
  return user ? userToContractor(user, orders, quotes) : null;
}

async function driverView(userId: string) {
  const [user, deliveries] = await Promise.all([
    User.findOne({ id: userId }).lean(),
    Delivery.find({ driverId: userId }).lean(),
  ]);
  return user ? userToDriver(user, deliveries) : null;
}

export const AdminPeopleService = {
  async listContractors() {
    const [users, roster, orders, quotes] = await Promise.all([
      User.find({ role: 'contractor' }).lean(),
      Contractor.find().lean(),
      Order.find({}, { userId: 1, status: 1, total: 1 }).lean(),
      Quote.find({}, { userId: 1 }).lean(),
    ]);
    const ordersBy = groupBy(orders, (o) => o.userId);
    const quotesBy = groupBy(quotes, (q) => q.userId);
    const fromUsers = users.map((u) =>
      userToContractor(u, ordersBy.get(u.id) ?? [], quotesBy.get(u.id) ?? []),
    );
    const ids = new Set(fromUsers.map((c) => c.id));
    return [...fromUsers, ...roster.filter((c) => !ids.has(c.id)).map(({ _id, ...c }) => (void _id, c))];
  },

  async updateContractor(id: string, patch: Any) {
    const user = await User.findOne({ id, role: 'contractor' });
    if (user) {
      if ('status' in patch) user.set('approval', patch.status === 'active' ? 'Approved' : 'Pending');
      if ('company' in patch) user.set('company', patch.company);
      if ('contactName' in patch) user.set('name', patch.contactName);
      if ('phone' in patch) user.set('phone', patch.phone);
      await user.save();
      return contractorView(id);
    }
    const doc = await Contractor.findOneAndUpdate(
      { id },
      { $set: pick(patch, CONTRACTOR_FIELDS) },
      { returnDocument: 'after' },
    );
    if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'Contractor not found');
    return doc.toJSON();
  },

  async listDrivers() {
    const [users, roster, deliveries] = await Promise.all([
      User.find({ role: 'driver' }).lean(),
      Driver.find().lean(),
      Delivery.find({ driverId: { $ne: null } }, { driverId: 1, status: 1 }).lean(),
    ]);
    const byDriver = groupBy(deliveries, (d) => d.driverId);
    const fromUsers = users.map((u) => userToDriver(u, byDriver.get(u.id) ?? []));
    const ids = new Set(fromUsers.map((d) => d.id));
    return [...fromUsers, ...roster.filter((d) => !ids.has(d.id)).map(({ _id, ...d }) => (void _id, d))];
  },

  async updateDriver(id: string, patch: Any) {
    const user = await User.findOne({ id, role: 'driver' });
    if (user) {
      if ('status' in patch) user.set('driverStatus', patch.status);
      if ('vehicle' in patch) user.set('vehicle', patch.vehicle);
      if ('name' in patch) user.set('name', patch.name);
      if ('phone' in patch) user.set('phone', patch.phone);
      await user.save();
      return driverView(id);
    }
    const doc = await Driver.findOneAndUpdate(
      { id },
      { $set: pick(patch, DRIVER_FIELDS) },
      { returnDocument: 'after' },
    );
    if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'Driver not found');
    return doc.toJSON();
  },
};
