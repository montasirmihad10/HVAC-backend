import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const Mixed = Schema.Types.Mixed;

const orderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    /** Owner (the contractor who placed it). */
    userId: { type: String, index: true, default: null },
    company: String,
    createdAt: String,
    status: { type: String, index: true },
    items: { type: Mixed, default: [] },
    subtotal: Number,
    deliveryFee: Number,
    total: Number,
    address: Mixed,
    contactName: String,
    contactPhone: String,
    preferredDate: String,
    timeWindow: String,
    notes: String,
    liftgate: Boolean,
    driver: { type: Mixed, default: null },
    eta: { type: Mixed, default: null },
    timeline: { type: Mixed, default: [] },
    proofOfDelivery: { type: Mixed, default: null },
    payment: { type: Mixed, default: null },
    sitePhotos: { type: Mixed, default: [] },
  },
  schemaOptions(),
);
export const Order = model('Order', orderSchema);
