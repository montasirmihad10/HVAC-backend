/**
 * Demo data for the admin dashboard and the mobile apps.
 *
 *   npm run seed:demo            # insert demo data (skips if already seeded)
 *   npm run seed:demo -- --reset # remove all demo data, then insert it again
 *   npm run seed:demo -- --clean # remove all demo data only
 *
 * Everything created here is traceable, so --reset/--clean never touch real data:
 * demo users have `@demo.goodr.com` emails, demo product ids start with `prd-`, and
 * orders, deliveries, quotes, addresses and tickets belong to demo users. Demo order
 * and quote ids (including ones placed for the test accounts) are kept in `demoseeds`.
 *
 * All demo accounts use the password 12345678.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose, { Schema } from 'mongoose';

import { connectDB } from '../src/app/DB';
import {
  Activity,
  AdminNotification,
  AdminQuote,
  AuditLog,
  DriverNote,
  ProofPhoto,
} from '../src/app/modules/Admin/admin.model';
import { AddressModel } from '../src/app/modules/Address/address.model';
import { Category, Product } from '../src/app/modules/Catalog/catalog.model';
import { Delivery } from '../src/app/modules/Delivery/delivery.model';
import { Notification } from '../src/app/modules/Notification/notification.model';
import { Order } from '../src/app/modules/Order/order.model';
import { Quote } from '../src/app/modules/Quote/quote.model';
import { SupportTicket } from '../src/app/modules/Support/support.model';
import { User } from '../src/app/modules/User/user.model';
import {
  type DeliveryStatus,
  type OrderStatus,
  ORDER_STATUS_FLOW,
  formatDate,
  makeDeliveryTimeline,
  makeOrderTimeline,
} from '../src/app/utils/domain';
import { randomId } from '../src/app/utils/helpers';
import { nextId } from '../src/app/utils/sequence';

const PASSWORD = '12345678';
const DEMO_DOMAIN = '@demo.goodr.com';
const DEMO_EMAIL = /@demo\.goodr\.com$/;

/** Script-local record of the order/quote ids this seed created (for --clean). */
const DemoSeed = mongoose.model(
  'DemoSeed',
  new Schema({ key: { type: String, unique: true }, orders: [String], quotes: [String], at: String }),
);
const DAY = 24 * 60 * 60 * 1000;

/* ------------------------------ deterministic RNG ------------------------------ */
// Same data on every run, so screenshots and demos stay consistent.
let seed = 20261215;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const daysAgo = (d: number, hour = int(7, 17)) => {
  const t = new Date(Date.now() - d * DAY);
  t.setHours(hour, int(0, 59), 0, 0);
  return t;
};

/* ----------------------------------- catalog ----------------------------------- */
const IMG = {
  ac: 'https://images.unsplash.com/photo-1631545805968-2a3d24d0b7c4?auto=format&fit=crop&w=600&q=80',
  heatPump: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80',
  airHandler: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=600&q=80',
  furnace: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=600&q=80',
  miniSplit: 'https://images.unsplash.com/photo-1567789884554-0b844b597180?auto=format&fit=crop&w=600&q=80',
  rooftop: 'https://images.unsplash.com/photo-1635048424329-a9bfb146d7aa?auto=format&fit=crop&w=600&q=80',
  thermostat: 'https://images.unsplash.com/photo-1567925086350-6f4c50fadd97?auto=format&fit=crop&w=600&q=80',
  accessory: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=600&q=80',
};

// Same ids/icons as the mobile app's CATEGORIES constant.
const CATEGORIES = [
  { id: 'ac-systems', name: 'AC Systems', icon: 'air-conditioner', blurb: 'Split & packaged cooling systems' },
  { id: 'furnaces', name: 'Furnaces', icon: 'fire', blurb: 'Gas & electric heating furnaces' },
  { id: 'heat-pumps', name: 'Heat Pumps', icon: 'sun-snowflake', blurb: 'All-season heating & cooling' },
  { id: 'air-handlers', name: 'Air Handlers', icon: 'fan', blurb: 'Variable-speed indoor air movers' },
  { id: 'mini-splits', name: 'Ductless Mini Splits', icon: 'air-filter', blurb: 'Zoned ductless comfort' },
  { id: 'thermostats', name: 'Thermostats', icon: 'thermostat', blurb: 'Smart & programmable controls' },
  { id: 'rooftop-units', name: 'Rooftop Units', icon: 'home-roof', blurb: 'Commercial packaged RTUs', group: 'Commercial' },
  { id: 'accessories', name: 'Accessories', icon: 'tools', blurb: 'Parts, pads, line sets & more' },
];

type P = {
  slug: string; name: string; brand: 'Goodman' | 'Daikin' | 'Amana'; categoryId: string; model: string;
  price: number | null; image: string; systemType: string; capacity?: string; seer?: string; fuel?: string;
  efficiency?: string; stock: number; featured?: boolean; exclusive?: boolean;
};
const PRODUCTS: P[] = [
  { slug: 'goodman-gsxn3-ac', name: 'GSXN3 Straight Cool AC', brand: 'Goodman', categoryId: 'ac-systems', model: 'GSXN303010', price: 1849, image: IMG.ac, systemType: 'Straight AC', capacity: '2.5 Ton', seer: '14.3 SEER2', stock: 34, featured: true },
  { slug: 'goodman-glxs4-ac', name: 'GLXS4 Split System AC', brand: 'Goodman', categoryId: 'ac-systems', model: 'GLXS4BA3610', price: 2199, image: IMG.ac, systemType: 'Straight AC', capacity: '3 Ton', seer: '15.2 SEER2', stock: 21 },
  { slug: 'daikin-dx16-ac', name: 'DX16TC Inverter AC', brand: 'Daikin', categoryId: 'ac-systems', model: 'DX16TC0481', price: 3299, image: IMG.ac, systemType: 'Straight AC', capacity: '4 Ton', seer: '16.2 SEER2', stock: 12, featured: true },
  { slug: 'amana-asxv9-ac', name: 'ASXV9 Variable-Speed AC', brand: 'Amana', categoryId: 'ac-systems', model: 'ASXV9600', price: 4899, image: IMG.ac, systemType: 'Straight AC', capacity: '5 Ton', seer: '22 SEER2', stock: 6, exclusive: true },
  { slug: 'goodman-gr9s92-furnace', name: 'GR9S92 Gas Furnace', brand: 'Goodman', categoryId: 'furnaces', model: 'GR9S920603BN', price: 1399, image: IMG.furnace, systemType: 'Furnace', capacity: '60,000 BTU', fuel: 'Natural Gas', efficiency: '92% AFUE', stock: 40, featured: true },
  { slug: 'daikin-dm97mc-furnace', name: 'DM97MC Modulating Furnace', brand: 'Daikin', categoryId: 'furnaces', model: 'DM97MC0804CN', price: 2749, image: IMG.furnace, systemType: 'Furnace', capacity: '80,000 BTU', fuel: 'Natural Gas', efficiency: '97% AFUE', stock: 9 },
  { slug: 'amana-amvc96-furnace', name: 'AMVC96 Two-Stage Furnace', brand: 'Amana', categoryId: 'furnaces', model: 'AMVC961005DN', price: 2299, image: IMG.furnace, systemType: 'Furnace', capacity: '100,000 BTU', fuel: 'Natural Gas', efficiency: '96% AFUE', stock: 14 },
  { slug: 'goodman-gszb4-hp', name: 'GSZB4 Heat Pump', brand: 'Goodman', categoryId: 'heat-pumps', model: 'GSZB403010', price: 2399, image: IMG.heatPump, systemType: 'Heat Pump', capacity: '2.5 Ton', seer: '14.3 SEER2', stock: 18, featured: true },
  { slug: 'daikin-dz17-hp', name: 'DZ17VC Inverter Heat Pump', brand: 'Daikin', categoryId: 'heat-pumps', model: 'DZ17VC0361', price: 4199, image: IMG.heatPump, systemType: 'Heat Pump', capacity: '3 Ton', seer: '17.2 SEER2', stock: 7 },
  { slug: 'goodman-amst-ah', name: 'AMST Multi-Speed Air Handler', brand: 'Goodman', categoryId: 'air-handlers', model: 'AMST36CU1400', price: 1099, image: IMG.airHandler, systemType: 'Air Handler', capacity: '3 Ton', stock: 26 },
  { slug: 'daikin-mbvc-ah', name: 'MBVC Variable-Speed Air Handler', brand: 'Daikin', categoryId: 'air-handlers', model: 'MBVC2000AA-1', price: 1849, image: IMG.airHandler, systemType: 'Air Handler', capacity: '5 Ton', stock: 11 },
  { slug: 'daikin-fit-ms', name: 'FIT 18K Ductless Mini Split', brand: 'Daikin', categoryId: 'mini-splits', model: 'FTX18AXVJU', price: 2599, image: IMG.miniSplit, systemType: 'Mini Split', capacity: '18,000 BTU', seer: '20 SEER2', stock: 15, featured: true },
  { slug: 'goodman-ms-12k', name: '12K Single-Zone Mini Split', brand: 'Goodman', categoryId: 'mini-splits', model: 'GMS12HPV', price: 1299, image: IMG.miniSplit, systemType: 'Mini Split', capacity: '12,000 BTU', seer: '21 SEER2', stock: 22 },
  { slug: 'daikin-dct-rtu', name: 'DCT 10-Ton Rooftop Unit', brand: 'Daikin', categoryId: 'rooftop-units', model: 'DCT120XXX4', price: null, image: IMG.rooftop, systemType: 'Rooftop Unit', capacity: '10 Ton', stock: 3 },
  { slug: 'goodman-gph14-rtu', name: 'GPH14 Packaged Heat Pump', brand: 'Goodman', categoryId: 'rooftop-units', model: 'GPH1448H41', price: 3899, image: IMG.rooftop, systemType: 'Rooftop Unit', capacity: '4 Ton', seer: '13.4 SEER2', stock: 5 },
  { slug: 'daikin-one-plus', name: 'Daikin One+ Smart Thermostat', brand: 'Daikin', categoryId: 'thermostats', model: 'DTST-ONE-ADA-A', price: 289, image: IMG.thermostat, systemType: 'Thermostat', stock: 80 },
  { slug: 'amana-comfortnet', name: 'ComfortNet Communicating Thermostat', brand: 'Amana', categoryId: 'thermostats', model: 'CTK04AE', price: 219, image: IMG.thermostat, systemType: 'Thermostat', stock: 55 },
  { slug: 'goodman-lineset', name: '3/8 x 3/4 Line Set, 25 ft', brand: 'Goodman', categoryId: 'accessories', model: 'LS-3834-25', price: 149, image: IMG.accessory, systemType: 'Accessory', stock: 120 },
  { slug: 'goodman-pad', name: 'Condenser Pad 36 x 36', brand: 'Goodman', categoryId: 'accessories', model: 'PAD-3636', price: 79, image: IMG.accessory, systemType: 'Accessory', stock: 95 },
];

/* ------------------------------------ people ------------------------------------ */
const CONTRACTORS = [
  { name: 'Marcus Reed', company: 'Reed Climate Solutions', city: 'Austin', state: 'TX', zip: '78701', street: '1201 E 6th St' },
  { name: 'Sofia Alvarez', company: 'Alvarez Heating & Air', city: 'San Antonio', state: 'TX', zip: '78205', street: '410 Commerce St' },
  { name: 'Derek Hollis', company: 'Hollis Mechanical', city: 'Dallas', state: 'TX', zip: '75201', street: '2100 Ross Ave' },
  { name: 'Priya Natarajan', company: 'CoolFlow HVAC', city: 'Houston', state: 'TX', zip: '77002', street: '909 Fannin St' },
  { name: 'Tom Becker', company: 'Becker Home Comfort', city: 'Round Rock', state: 'TX', zip: '78664', street: '301 N Mays St' },
  { name: 'Angela Park', company: 'Northstar Building Services', city: 'Plano', state: 'TX', zip: '75074', street: '1520 Ave K' },
];
const DRIVERS = [
  { name: 'Luis Ortega', vehicle: 'Ford Transit 350 · TX-4KD-219', status: 'Online' },
  { name: 'Jamal Carter', vehicle: 'Isuzu NPR Box Truck · TX-8RM-552', status: 'On Delivery' },
  { name: 'Hannah Kim', vehicle: 'Ram ProMaster 2500 · TX-2PL-731', status: 'Online' },
  { name: 'Victor Nguyen', vehicle: 'Chevy Express 3500 · TX-6WN-084', status: 'Offline' },
];
const slugEmail = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${DEMO_DOMAIN}`;

/* --------------------------------- cleanup --------------------------------- */
async function clean() {
  const demoUsers = await User.find({ email: DEMO_EMAIL }, { id: 1 }).lean();
  const ids = demoUsers.map((u) => u.id);
  const record = await DemoSeed.findOne({ key: 'demo' }).lean();
  const orderIds = record?.orders ?? [];
  const quoteIds = record?.quotes ?? [];

  const r = await Promise.all([
    Order.deleteMany({ $or: [{ userId: { $in: ids } }, { id: { $in: orderIds } }] }),
    Delivery.deleteMany({ $or: [{ contractorId: { $in: ids } }, { driverId: { $in: ids } }, { orderId: { $in: orderIds } }] }),
    Quote.deleteMany({ $or: [{ userId: { $in: ids } }, { id: { $in: quoteIds } }] }),
    AddressModel.deleteMany({ userId: { $in: ids } }),
    SupportTicket.deleteMany({ userId: { $in: ids } }),
    Notification.deleteMany({ userId: { $in: ids } }),
    Activity.deleteMany({ id: /^act_demo_/ }),
    AdminQuote.deleteMany({ id: /^demo-/ }),
    DriverNote.deleteMany({ id: /^demo-/ }),
    ProofPhoto.deleteMany({ id: /^demo-/ }),
    AdminNotification.deleteMany({ id: /^demo-/ }),
    AuditLog.deleteMany({ id: /^demo-/ }),
    Product.deleteMany({ id: /^prd-/ }),
    User.deleteMany({ email: DEMO_EMAIL }),
    DemoSeed.deleteOne({ key: 'demo' }),
  ]);
  console.log(
    `[demo] removed: ${r[0].deletedCount} orders, ${r[1].deletedCount} deliveries, ${r[2].deletedCount} quotes, ` +
      `${r[r.length - 3].deletedCount} products, ${r[r.length - 2].deletedCount} users`,
  );
}

/* ---------------------------------- seeding ---------------------------------- */
async function seedDemo() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // Categories: upsert by the app's fixed ids (safe to re-run, never duplicated).
  for (const c of CATEGORIES) {
    await Category.updateOne({ id: c.id }, { $set: { ...c, active: true } }, { upsert: true });
  }

  // Products
  const now = new Date();
  const products = await Product.insertMany(
    PRODUCTS.map((p) => ({
      id: `prd-${p.slug}`,
      name: p.name,
      brand: p.brand,
      categoryId: p.categoryId,
      model: p.model,
      capacity: p.capacity,
      seerRating: p.seer,
      fuelType: p.fuel ?? (p.categoryId === 'furnaces' ? 'Natural Gas' : 'Electric'),
      efficiency: p.efficiency ?? p.seer,
      warranty: p.brand === 'Amana' ? 'Lifetime unit replacement' : '10-year parts',
      price: p.price,
      availability: p.stock > 10 ? 'In Stock' : p.stock > 0 ? 'Low Stock' : 'Out of Stock',
      image: p.image,
      exclusive: Boolean(p.exclusive),
      rating: Number((4.3 + rand() * 0.6).toFixed(1)),
      reviews: int(12, 240),
      description: `${p.brand} ${p.name}${p.capacity ? ` (${p.capacity})` : ''} — contractor-grade equipment with fast job-site delivery.`,
      specs: [
        ...(p.capacity ? [{ label: 'Capacity', value: p.capacity }] : []),
        ...(p.seer ? [{ label: 'Efficiency', value: p.seer }] : []),
        ...(p.efficiency && !p.seer ? [{ label: 'Efficiency', value: p.efficiency }] : []),
        { label: 'Model', value: p.model },
      ],
      systemType: p.systemType,
      stock: p.stock,
      active: true,
      featured: Boolean(p.featured),
      updatedAt: now.toISOString(),
      priceHistory: p.price ? [{ at: daysAgo(60).toISOString(), price: Math.round(p.price * 1.05), by: 'admin@gmail.com' }] : [],
    })),
  );
  for (const c of CATEGORIES) {
    await Category.updateOne({ id: c.id }, { $set: { productCount: await Product.countDocuments({ categoryId: c.id }) } });
  }
  const priced = products.filter((p) => p.price != null);

  // Contractors (+ the existing contractor@gmail.com test account, if present)
  const contractorDocs = await User.insertMany(
    CONTRACTORS.map((c, i) => ({
      id: randomId('usr'),
      role: 'contractor',
      name: c.name,
      email: slugEmail(c.name),
      phone: `+1512555${String(1100 + i).padStart(4, '0')}`,
      company: c.company,
      businessType: i % 3 === 2 ? 'Commercial Contractor' : 'Residential Contractor',
      approval: i === 5 ? 'Pending' : 'Approved',
      address: `${c.street}, ${c.city}, ${c.state} ${c.zip}`,
      passwordHash,
    })),
  );
  const drivers = await User.insertMany(
    DRIVERS.map((d, i) => ({
      id: randomId('usr'),
      role: 'driver',
      name: d.name,
      email: slugEmail(d.name),
      phone: `+1512555${String(2100 + i).padStart(4, '0')}`,
      vehicle: d.vehicle,
      driverStatus: d.status,
      completedDeliveries: 0,
      rating: Number((4.6 + rand() * 0.4).toFixed(1)),
      passwordHash,
    })),
  );
  const testContractor = await User.findOne({ email: 'contractor@gmail.com', role: 'contractor' });
  const testDriver = await User.findOne({ email: 'driver@gmail.com', role: 'driver' });

  // One default job-site address per contractor
  const contractors = contractorDocs.map((u, i) => ({ user: u, info: CONTRACTORS[i] }));
  for (const { user, info } of contractors) {
    await AddressModel.create({
      id: `addr-demo-${user.id}`,
      userId: user.id,
      label: `${info.company.split(' ')[0]} HQ`,
      line1: info.street,
      city: info.city,
      state: info.state,
      zip: info.zip,
      contactName: user.name,
      contactPhone: user.phone,
      isDefault: true,
    });
  }

  // Owners pool: demo contractors, plus a few orders for the test account so the app isn't empty.
  type Owner = {
    user: { id: string; name?: string | null; phone?: string | null };
    info: (typeof CONTRACTORS)[number];
  };
  const owners: Owner[] = contractors.map((c) => ({ user: c.user, info: c.info }));
  if (testContractor) {
    owners.push({
      user: testContractor,
      info: { name: testContractor.name ?? 'Test Contractor', company: testContractor.company ?? 'Test HVAC Co', city: 'Austin', state: 'TX', zip: '78702', street: '1800 E Cesar Chavez St' },
    });
  }
  const driverPool = [...drivers, ...(testDriver ? [testDriver] : [])];

  // Orders + deliveries over the last 12 weeks (busier recently), so every dashboard chart has data.
  const orderIds: string[] = [];
  const completedByDriver = new Map<string, number>();
  const ORDER_COUNT = 56;
  for (let n = 0; n < ORDER_COUNT; n++) {
    const age = Math.floor(Math.pow(rand(), 1.4) * 84); // 0..83 days, skewed to recent
    const created = daysAgo(age);
    const owner = n % 9 === 0 && testContractor ? owners[owners.length - 1] : pick(owners.slice(0, contractors.length));
    const lineCount = int(1, 3);
    const lines = Array.from({ length: lineCount }, () => pick(priced));
    const items = [...new Map(lines.map((p) => [p.id, p])).values()].map((p) => ({
      productId: p.id, name: p.name, brand: p.brand, model: p.model,
      quantity: p.categoryId === 'accessories' || p.categoryId === 'thermostats' ? int(2, 6) : int(1, 3),
      unitPrice: p.price as number, image: p.image,
    }));
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const deliveryFee = pick([0, 0, 45, 120] as const);
    const total = subtotal + deliveryFee;

    let status: OrderStatus;
    if (age > 10) status = rand() < 0.08 ? 'Cancelled' : 'Delivered';
    else if (age > 5) status = pick(['Delivered', 'Delivered', 'Out for Delivery', 'Preparing'] as const);
    else if (age > 1) status = pick(['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'] as const);
    else status = pick(['Pending', 'Pending', 'Confirmed'] as const);

    const flowIdx = ORDER_STATUS_FLOW.indexOf(status);
    const stamps: Partial<Record<OrderStatus, string>> = { Pending: formatDate(created) };
    ORDER_STATUS_FLOW.forEach((s, i) => {
      if (i > 0 && i <= flowIdx) stamps[s] = formatDate(new Date(created.getTime() + i * 0.6 * DAY));
    });
    if (status === 'Cancelled') stamps.Cancelled = formatDate(new Date(created.getTime() + 0.3 * DAY));

    const needsDriver = ['Out for Delivery', 'Delivered'].includes(status) || (status === 'Preparing' && rand() < 0.5);
    const driver = needsDriver ? pick(driverPool) : null;
    const deliveredAt = new Date(created.getTime() + int(2, 4) * DAY * 0.6);
    const address = {
      label: pick(['Job Site', 'Warehouse', 'New Build', 'Retrofit Site']),
      line1: `${int(100, 9800)} ${pick(['Oak', 'Cedar', 'Lamar', 'Burnet', 'Congress', 'Riverside'])} ${pick(['St', 'Ave', 'Blvd', 'Dr'])}`,
      city: owner.info.city, state: owner.info.state, zip: owner.info.zip,
    };
    const timeWindow = pick(['Morning (7–10 AM)', 'Midday (10 AM–1 PM)', 'Afternoon (1–4 PM)']);
    const id = await nextId('MH-', 1060);
    orderIds.push(id);

    const paidByCard = rand() < 0.7;
    await Order.create({
      id, userId: owner.user.id, company: owner.info.company, createdAt: created.toISOString(), status,
      items, subtotal, deliveryFee, total, address,
      contactName: owner.user.name, contactPhone: owner.user.phone,
      preferredDate: formatDate(new Date(created.getTime() + 2 * DAY)), timeWindow,
      notes: pick(['', '', 'Call on arrival', 'Gate code 4410', 'Use rear loading dock', 'Liftgate needed']),
      liftgate: rand() < 0.3, sitePhotos: [],
      driver: driver ? { id: driver.id, name: driver.name } : null,
      eta: status === 'Out for Delivery' ? `${int(20, 90)} min` : status === 'Delivered' ? `Delivered · ${formatDate(deliveredAt)}` : null,
      timeline: makeOrderTimeline(status, stamps),
      proofOfDelivery: status === 'Delivered' ? { photos: [IMG.accessory], signedBy: owner.user.name, at: deliveredAt.toISOString() } : null,
      payment: {
        status: paidByCard || status === 'Delivered' ? 'Paid' : 'Pending',
        brand: paidByCard ? pick(['Visa', 'Mastercard', 'Amex']) : undefined,
        last4: paidByCard ? String(int(1000, 9999)) : undefined,
        method: paidByCard ? 'Card' : 'Net 30 Terms',
        paidAt: paidByCard ? created.toLocaleString() : null,
      },
    });

    const dStatus: DeliveryStatus =
      status === 'Delivered' ? 'Delivered'
      : status === 'Out for Delivery' ? pick(['En Route', 'Arrived'] as const)
      : status === 'Cancelled' ? 'Unassigned'
      : driver ? pick(['Assigned', 'Accepted'] as const)
      : 'Available';
    if (dStatus === 'Delivered' && driver) completedByDriver.set(driver.id, (completedByDriver.get(driver.id) ?? 0) + 1);
    await Delivery.create({
      id: `DEL-${id}`, orderId: id, contractorId: owner.user.id,
      driverId: driver?.id ?? null, driverName: driver?.name ?? null,
      status: dStatus, priority: deliveryFee === 120 ? 'High' : 'Normal',
      company: owner.info.company, contractorName: owner.user.name, contactPhone: owner.user.phone,
      jobSite: address.label, address, timeWindow,
      scheduledDate: formatDate(new Date(created.getTime() + 2 * DAY)),
      eta: dStatus === 'En Route' ? `${int(15, 60)} min` : null,
      distanceMi: Number((3 + rand() * 30).toFixed(1)),
      instructions: '', items, notes: '',
      timeline: makeDeliveryTimeline(dStatus, dStatus === 'Delivered' ? { Delivered: formatDate(deliveredAt) } : undefined),
      proofOfDelivery: dStatus === 'Delivered' ? { photos: [IMG.accessory], at: deliveredAt.toISOString() } : null,
      completedAt: dStatus === 'Delivered' ? formatDate(deliveredAt) : null,
      issue: null,
    });
  }
  for (const [driverId, count] of completedByDriver) {
    await User.updateOne({ id: driverId }, { $inc: { completedDeliveries: count } });
  }

  // Quotes (pricing requests) in every status
  const quoteIds: string[] = [];
  const QUOTE_STATUSES = ['Pending', 'Pending', 'Pending', 'Approved', 'Approved', 'Accepted', 'Accepted', 'Rejected', 'Expired'] as const;
  for (let n = 0; n < 16; n++) {
    const owner = n % 7 === 0 && testContractor ? owners[owners.length - 1] : pick(owners.slice(0, contractors.length));
    const p = pick(products);
    const status = QUOTE_STATUSES[n % QUOTE_STATUSES.length];
    const submitted = daysAgo(int(0, 40));
    const quoted = status === 'Pending' ? null : Math.round((p.price ?? 9800) * int(2, 6) * 0.92);
    const id = await nextId('Q-', 2090);
    quoteIds.push(id);
    await Quote.create({
      id, userId: owner.user.id, contractorName: owner.user.name, company: owner.info.company,
      equipmentType: p.systemType, brandPreference: p.brand, model: p.model, capacity: p.capacity,
      projectType: pick(['New Construction', 'Replacement', 'Commercial Retrofit']),
      quantity: int(2, 6), jobSite: `${owner.info.city}, ${owner.info.state}`,
      neededBy: formatDate(new Date(submitted.getTime() + int(7, 30) * DAY)),
      notes: pick(['Need pricing for a multi-unit build.', 'Looking for best price on a bulk order.', 'Customer prefers this brand.', '']),
      attachments: 0, attachmentUrls: [],
      submittedAt: submitted.toISOString(), updatedAt: submitted.toISOString(), status,
      quotedPrice: quoted,
      supplierResponse: quoted ? `Volume pricing applied. Price holds for 14 days.` : null,
      expiresAt: quoted ? new Date(submitted.getTime() + 14 * DAY).toISOString() : null,
      systemType: p.systemType, needDelivery: 'Yes', deliveryType: 'Job Site', urgency: pick(['Standard', 'Urgent']),
    });
  }

  // Support conversations (one thread per user, same shape as the app creates)
  const supportTopics = [
    { user: contractors[0].user, role: 'Contractor', status: 'open', msgs: ['Hi, my order is showing "Preparing" for two days. Any update?'] },
    { user: contractors[1].user, role: 'Contractor', status: 'pending', msgs: ['Can I change the delivery window on my order?', 'Sure — which window works best?', 'Afternoon please.'] },
    { user: contractors[3].user, role: 'Contractor', status: 'resolved', msgs: ['Invoice total looks off by $45.', 'That was the scheduled delivery fee — I\'ve sent a breakdown.', 'Got it, thanks!'] },
    { user: drivers[1], role: 'Driver', status: 'open', msgs: ['Customer site gate is locked, nobody answering.'] },
    { user: drivers[2], role: 'Driver', status: 'resolved', msgs: ['App froze while uploading proof photo.', 'Please update to the latest version — fixed now.'] },
  ];
  for (const t of supportTopics) {
    const at = daysAgo(int(0, 6));
    const messages = t.msgs.map((text, i) => ({
      id: randomId('m'),
      sender: i % 2 === 0 ? 'user' : 'agent',
      text,
      at: new Date(at.getTime() + i * 15 * 60 * 1000).toISOString(),
    }));
    await SupportTicket.create({
      id: `st-${t.user.id}`, userId: t.user.id, from: t.user.name, role: t.role,
      subject: t.msgs[0].slice(0, 60), preview: t.msgs[t.msgs.length - 1], status: t.status,
      at: messages[messages.length - 1].at, unread: t.status === 'open', unreadForUser: false, messages,
    });
  }

  // Admin-side records: quote builder, driver notes, proof-of-delivery gallery, broadcasts, audit trail
  const delivered = await Order.find({ id: { $in: orderIds }, status: 'Delivered' }).sort({ createdAt: -1 }).limit(10).lean();
  const PHOTO_COLORS = ['#2e90fa', '#22d3ee', '#22c55e', '#f5a524', '#a78bfa'];
  await ProofPhoto.insertMany(
    delivered.map((o, i) => ({
      id: `demo-pp-${o.id}`,
      orderId: o.id,
      driverId: (o.driver as { id?: string } | null)?.id,
      driver: (o.driver as { name?: string } | null)?.name ?? 'Driver',
      contractor: o.company,
      address: `${(o.address as { line1?: string })?.line1 ?? ''}, ${(o.address as { city?: string })?.city ?? ''}`,
      deliveredAt: (o.proofOfDelivery as { at?: string } | null)?.at ?? o.createdAt,
      signedBy: o.contactName,
      color: PHOTO_COLORS[i % PHOTO_COLORS.length],
    })),
  );
  const NOTE_TEXT: [string, string][] = [
    ['issue', 'Gate locked on arrival — waited 15 minutes for site contact.'],
    ['damage', 'Outer carton dented in transit; unit inspected, no visible damage.'],
    ['unavailable', 'Site contact unreachable. Left unit with the general contractor.'],
    ['general', 'Delivered to the rear loading dock as requested.'],
    ['general', 'Customer asked to schedule the next delivery for mornings.'],
  ];
  await DriverNote.insertMany(
    delivered.slice(0, NOTE_TEXT.length).map((o, i) => ({
      id: `demo-dn-${o.id}`,
      orderId: o.id,
      driverId: (o.driver as { id?: string } | null)?.id,
      driver: (o.driver as { name?: string } | null)?.name ?? 'Driver',
      type: NOTE_TEXT[i][0],
      text: NOTE_TEXT[i][1],
      at: o.createdAt,
    })),
  );
  const ADMIN_QUOTE_STATUSES = ['draft', 'sent', 'sent', 'accepted', 'rejected'] as const;
  await AdminQuote.insertMany(
    ADMIN_QUOTE_STATUSES.map((status, i) => {
      const c = contractors[i % contractors.length];
      const lines = Array.from({ length: int(1, 3) }, () => {
        const p = pick(priced);
        return { productId: p.id, name: p.name, quantity: int(1, 5), unitPrice: p.price as number, discount: pick([0, 5, 10]) };
      });
      const total = Math.round(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice * (1 - l.discount / 100), 0));
      const created = daysAgo(int(1, 25));
      return {
        id: `demo-q-${i + 1}`,
        contractorId: c.user.id,
        contractor: c.info.company,
        lines,
        notes: pick(['Volume discount applied.', 'Includes job-site delivery.', '']),
        validUntil: new Date(created.getTime() + 30 * DAY).toISOString(),
        status,
        createdAt: created.toISOString(),
        total,
      };
    }),
  );
  await AdminNotification.insertMany([
    { id: 'demo-bc-1', title: 'Holiday delivery schedule', body: 'Deliveries pause Dec 24–25. Orders placed before Dec 22 ship this week.', audience: 'all', priority: 'high', status: 'sent', at: daysAgo(2).toISOString(), reach: contractors.length + drivers.length },
    { id: 'demo-bc-2', title: 'New Daikin inventory in stock', body: 'DX16TC and FIT mini splits are back in stock with same-week delivery.', audience: 'contractors', priority: 'normal', status: 'sent', at: daysAgo(6).toISOString(), reach: contractors.length },
    { id: 'demo-bc-3', title: 'Proof-of-delivery reminder', body: 'Please capture a photo and signature on every drop-off.', audience: 'drivers', priority: 'normal', status: 'sent', at: daysAgo(12).toISOString(), reach: drivers.length },
    { id: 'demo-bc-4', title: 'Spring tune-up promo', body: '10% off thermostats and accessories through March.', audience: 'contractors', priority: 'normal', status: 'scheduled', at: new Date(Date.now() + 5 * DAY).toISOString(), reach: 0 },
  ]);
  const AUDIT: [string, string][] = [
    ['POST', 'products'], ['PUT', 'products'], ['PATCH', 'orders'], ['PATCH', 'orders'],
    ['PUT', 'pricing-requests'], ['POST', 'notifications'], ['PUT', 'settings'], ['PATCH', 'drivers'],
  ];
  await AuditLog.insertMany(
    AUDIT.map(([method, entity], i) => ({
      id: `demo-al-${i + 1}`,
      admin: 'admin@gmail.com',
      action: `${method} /admin/${entity}`,
      entity,
      at: daysAgo(i * 2).toISOString(),
      ip: `103.174.189.${int(10, 250)}`,
    })),
  );

  // Recent activity feed for the dashboard
  const recentOrders = await Order.find({ id: { $in: orderIds } }).sort({ createdAt: -1 }).limit(12).lean();
  const activity = [
    ...recentOrders.map((o) => ({ actor: o.company, action: 'placed new order', target: `Order #${o.id} ($${o.total})`, kind: 'order', at: o.createdAt })),
    ...contractors.slice(0, 3).map((c, i) => ({ actor: c.user.name, action: 'registered as a new contractor', target: c.info.company, kind: 'contractor', at: daysAgo(20 + i * 9).toISOString() })),
    ...drivers.slice(0, 2).map((d, i) => ({ actor: d.name, action: 'registered as a new driver', target: d.vehicle, kind: 'driver', at: daysAgo(30 + i * 11).toISOString() })),
    { actor: 'admin', action: 'updated pricing for', target: 'GSXN3 Straight Cool AC', kind: 'product', at: daysAgo(3).toISOString() },
  ];
  await Activity.insertMany(activity.map((a) => ({ id: randomId('act_demo'), ...a })));

  await DemoSeed.updateOne(
    { key: 'demo' },
    { $set: { orders: orderIds, quotes: quoteIds, at: new Date().toISOString() } },
    { upsert: true },
  );

  console.log(
    `[demo] seeded: ${CATEGORIES.length} categories, ${products.length} products, ${contractors.length} contractors, ` +
      `${drivers.length} drivers, ${orderIds.length} orders + deliveries, ${quoteIds.length} quotes, ` +
      `${supportTopics.length} support threads, ${activity.length} activity entries, ${delivered.length} proof photos, ` +
      `${ADMIN_QUOTE_STATUSES.length} admin quotes, 4 broadcasts, ${AUDIT.length} audit entries`,
  );
  console.log(`[demo] demo logins use password ${PASSWORD}, e.g. ${contractorDocs[0].email} / ${drivers[0].email}`);
}

(async () => {
  const args = process.argv.slice(2);
  await connectDB();
  try {
    if (args.includes('--clean') || args.includes('--reset')) await clean();
    if (!args.includes('--clean')) {
      if (await User.exists({ email: DEMO_EMAIL })) {
        console.log('[demo] demo data already present — run with --reset to re-create it');
      } else {
        await seedDemo();
      }
    }
  } finally {
    await mongoose.disconnect();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
