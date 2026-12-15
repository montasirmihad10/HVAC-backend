/**
 * Contractors and drivers for the admin: app accounts (users) merged with the
 * admin's own roster records, with order/quote/delivery stats computed in one
 * pass (grouped by owner) instead of rescanning every collection per user.
 */
import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import {
  CONTRACTOR_STATUS_A2B,
  DRIVER_STATUS_A2B,
  userToContractor,
  userToDriver,
} from '../../../utils/adapters';
import { makeDeliveryTimeline } from '../../../utils/domain';
import { randomId } from '../../../utils/helpers';
import { logActivity } from '../../../utils/activity';
import { purgeUser } from '../../Auth/auth.service';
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

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());

/** Email must be valid and not used by another account. */
async function assertEmailFree(email: string, exceptUserId?: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Enter a valid email address');
  }
  const taken = await User.findOne({ email }, { id: 1 }).lean();
  if (taken && taken.id !== exceptUserId) {
    throw new AppError(httpStatus.CONFLICT, 'An account with that email already exists');
  }
}

/** Admin contractor fields → User fields (only keys present in the patch). */
async function contractorPatchToUser(patch: Any, userId?: string): Promise<Any> {
  const out: Any = {};
  if ('contactName' in patch) out.name = str(patch.contactName);
  if ('company' in patch) out.company = str(patch.company);
  if ('phone' in patch) out.phone = str(patch.phone);
  if ('address' in patch) out.address = str(patch.address);
  if ('city' in patch) out.city = str(patch.city);
  if ('state' in patch) out.state = str(patch.state);
  if ('businessType' in patch) out.businessType = str(patch.businessType);
  if ('status' in patch) {
    const approval = CONTRACTOR_STATUS_A2B[patch.status];
    if (!approval) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid contractor status');
    out.approval = approval;
  }
  if ('email' in patch) {
    out.email = str(patch.email).toLowerCase();
    await assertEmailFree(out.email, userId);
  }
  return out;
}

/** Admin driver fields → User fields (only keys present in the patch). */
async function driverPatchToUser(patch: Any, userId?: string): Promise<Any> {
  const out: Any = {};
  for (const k of ['name', 'phone', 'vehicle', 'plate', 'zone'] as const) {
    if (k in patch) out[k] = str(patch[k]);
  }
  if ('status' in patch) {
    const status = DRIVER_STATUS_A2B[patch.status];
    if (!status) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid driver status');
    out.driverStatus = status;
  }
  if ('email' in patch) {
    out.email = str(patch.email).toLowerCase();
    await assertEmailFree(out.email, userId);
  }
  return out;
}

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
      user.set(await contractorPatchToUser(patch, id));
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
      user.set(await driverPatchToUser(patch, id));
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

  /**
   * Create a contractor app account. It has no password: the contractor signs in
   * after setting one with "Forgot password" on the login screen.
   */
  async createContractor(input: Any) {
    if (!str(input.company) && !str(input.contactName)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Company or contact name is required');
    }
    if (!str(input.email)) throw new AppError(httpStatus.BAD_REQUEST, 'Email is required');
    const fields = await contractorPatchToUser({ status: 'active', ...input });
    const user = await User.create({
      id: randomId('usr'),
      role: 'contractor',
      passwordHash: null,
      approval: 'Approved',
      ...fields,
      name: fields.name || fields.company,
    });
    await logActivity({ actor: 'Admin', action: 'added contractor', target: user.company ?? user.name ?? '', kind: 'contractor' });
    return contractorView(user.id);
  },

  /** Remove a contractor: their account and personal data. Orders and quotes stay as records. */
  async removeContractor(id: string) {
    const user = await User.findOne({ id, role: 'contractor' });
    if (user) {
      await purgeUser(user);
      return { id };
    }
    const { deletedCount } = await Contractor.deleteOne({ id });
    if (!deletedCount) throw new AppError(httpStatus.NOT_FOUND, 'Contractor not found');
    return { id };
  },

  /** Create a driver app account (password set via "Forgot password"). */
  async createDriver(input: Any) {
    if (!str(input.name)) throw new AppError(httpStatus.BAD_REQUEST, 'Driver name is required');
    if (!str(input.email)) throw new AppError(httpStatus.BAD_REQUEST, 'Email is required');
    const fields = await driverPatchToUser({ status: 'offline', ...input });
    const user = await User.create({
      id: randomId('usr'),
      role: 'driver',
      passwordHash: null,
      completedDeliveries: 0,
      rating: 5,
      ...fields,
    });
    await logActivity({ actor: 'Admin', action: 'added driver', target: user.name ?? '', kind: 'driver' });
    return driverView(user.id);
  },

  /** Remove a driver. Their unfinished deliveries go back on the job board. */
  async removeDriver(id: string) {
    const user = await User.findOne({ id, role: 'driver' });
    if (!user) {
      const { deletedCount } = await Driver.deleteOne({ id });
      if (!deletedCount) throw new AppError(httpStatus.NOT_FOUND, 'Driver not found');
      return { id };
    }
    await Delivery.updateMany(
      { driverId: id, status: { $in: ['Assigned', 'Accepted', 'En Route', 'Arrived'] } },
      { $set: { driverId: null, driverName: null, status: 'Available', timeline: makeDeliveryTimeline('Available') } },
    );
    await Order.updateMany(
      { 'driver.id': id, status: { $nin: ['Delivered', 'Cancelled'] } },
      { $set: { driver: null } },
    );
    await purgeUser(user);
    return { id };
  },
};
