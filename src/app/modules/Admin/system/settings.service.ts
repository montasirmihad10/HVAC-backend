/** Admin app settings — one persisted document (id: 'app'), merged per section. */
import { Setting } from '../admin.model';

const SECTIONS = ['profile', 'business', 'zones', 'availability', 'alerts'] as const;

const DEFAULTS = {
  id: 'app',
  profile: { name: 'Operations Admin', email: 'ops@goodr.com', phone: '(800) 555-4663', avatar: '' },
  business: {
    legalName: 'GOODR HVAC Supply',
    supportEmail: 'support@goodr.com',
    supportPhone: '(800) 555-4663',
    address: '740 Industrial Pkwy, Denver, CO 80216',
    currency: 'USD',
    timezone: 'America/Denver',
  },
  zones: { Denver: true, Aurora: true, Lakewood: true, 'Highlands Ranch': true, Englewood: false },
  availability: {
    defaultAvailability: 'in_stock',
    lowStockThreshold: 5,
    autoAssign: false,
    notifyLowStock: true,
  },
  alerts: {
    newOrder: true,
    delayedDelivery: true,
    lowStock: true,
    failedPayment: true,
    newContractor: false,
  },
};

const getOrCreate = async () =>
  (await Setting.findOneAndUpdate(
    { id: 'app' },
    { $setOnInsert: DEFAULTS },
    { upsert: true, returnDocument: 'after' },
  ))!;

export const SettingsService = {
  get: async () => (await getOrCreate()).toJSON(),

  async update(body: Record<string, unknown>) {
    const doc = await getOrCreate();
    for (const section of SECTIONS) {
      const value = body[section];
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        doc.set(section, { ...(doc.get(section) ?? {}), ...value });
        doc.markModified(section);
      }
    }
    doc.set('updatedAt', new Date().toISOString());
    await doc.save();
    return doc.toJSON();
  },
};
