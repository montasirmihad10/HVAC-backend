/**
 * Creates the App Store review driver account with one active and one past
 * delivery, so reviewers can exercise the driver flow.
 *
 *   APPLE_REVIEW_PASSWORD=... npm run seed:apple
 *
 * Idempotent: re-running leaves existing records untouched.
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { connectDB } from '../src/app/DB';
import { makeDeliveryTimeline, makeOrderTimeline } from '../src/app/utils/domain';
import { randomId } from '../src/app/utils/helpers';
import { Delivery } from '../src/app/modules/Delivery/delivery.model';
import { Order } from '../src/app/modules/Order/order.model';
import { User } from '../src/app/modules/User/user.model';

const EMAIL = 'applereview@mrheat.com';

async function main() {
  const password = process.env.APPLE_REVIEW_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Set APPLE_REVIEW_PASSWORD (8+ characters) to the password given to App Review');
  }
  await connectDB();

  let user = await User.findOne({ email: EMAIL });
  if (!user) {
    user = await User.create({
      id: randomId('usr'),
      role: 'driver',
      name: 'Apple Review Driver',
      email: EMAIL,
      phone: '555-010-2020',
      passwordHash: await bcrypt.hash(password, 10),
      isDemo: true,
      vehicle: 'Box Truck 2',
      driverStatus: 'Online',
      completedDeliveries: 12,
      rating: 4.8,
    });
    console.log(`Created review driver ${user.id}`);
  }

  const address = {
    label: 'Job Site A',
    line1: '123 Infinite Loop',
    city: 'Cupertino',
    state: 'CA',
    zip: '95014',
    contactName: 'Site Contact',
    contactPhone: '555-123-4567',
  };
  const items = [
    {
      productId: 'demo-ac',
      name: '5-Ton AC Unit',
      brand: 'GOODR',
      model: 'AC-5T',
      quantity: 1,
      unitPrice: 1200,
    },
    {
      productId: 'demo-tstat',
      name: 'Thermostat',
      brand: 'GOODR',
      model: 'T-100',
      quantity: 2,
      unitPrice: 50,
    },
  ];

  if (!(await Delivery.exists({ driverId: user.id, status: 'En Route' }))) {
    const orderId = randomId('ORD');
    await Order.create({
      id: orderId,
      createdAt: new Date().toISOString(),
      status: 'Out for Delivery',
      items,
      subtotal: 1300,
      deliveryFee: 45,
      total: 1345,
      address,
      contactName: address.contactName,
      contactPhone: address.contactPhone,
      timeWindow: 'Morning (8AM-12PM)',
      driver: { id: user.id, name: user.name },
      timeline: makeOrderTimeline('Out for Delivery'),
    });
    await Delivery.create({
      id: `DEL-${orderId}`,
      orderId,
      driverId: user.id,
      driverName: user.name,
      status: 'En Route',
      priority: 'Normal',
      company: 'Mr. Heat',
      contractorName: address.contactName,
      contactPhone: address.contactPhone,
      jobSite: 'Main Street Project',
      address,
      timeWindow: 'Morning (8AM-12PM)',
      scheduledDate: new Date().toLocaleDateString(),
      distanceMi: 15.2,
      instructions: 'Deliver to back gate. Call upon arrival.',
      items,
      timeline: makeDeliveryTimeline('En Route'),
    });
    console.log('Created active delivery');
  }

  if (!(await Delivery.exists({ driverId: user.id, status: 'Delivered' }))) {
    await Delivery.create({
      id: randomId('DEL'),
      orderId: randomId('ORD'),
      driverId: user.id,
      driverName: user.name,
      status: 'Delivered',
      priority: 'Normal',
      company: 'Mr. Heat',
      contractorName: 'Past Customer',
      jobSite: 'South Campus',
      address: { ...address, label: 'Job Site B', line1: '456 Tech Way', city: 'San Jose', zip: '95110' },
      scheduledDate: new Date(Date.now() - 86_400_000).toLocaleDateString(),
      completedAt: new Date(Date.now() - 80_000_000).toLocaleString(),
      distanceMi: 8.4,
      items: [
        {
          productId: 'demo-furnace',
          name: 'Furnace',
          brand: 'GOODR',
          model: 'F-80',
          quantity: 1,
          unitPrice: 900,
        },
      ],
      timeline: makeDeliveryTimeline('Delivered'),
    });
    console.log('Created past delivery');
  }

  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
