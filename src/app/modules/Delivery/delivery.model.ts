import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const Mixed = Schema.Types.Mixed;

const deliverySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, index: true },
    /** Contractor who owns the linked order (for contractor-side access). */
    contractorId: { type: String, index: true, default: null },
    driverId: { type: String, index: true, default: null },
    driverName: { type: String, default: null },
    status: { type: String, index: true },
    priority: String,
    company: String,
    contractorName: String,
    contactPhone: String,
    jobSite: String,
    address: Mixed,
    timeWindow: String,
    scheduledDate: String,
    eta: { type: Mixed, default: null },
    distanceMi: Number,
    instructions: String,
    items: { type: Mixed, default: [] },
    notes: String,
    timeline: { type: Mixed, default: [] },
    proofOfDelivery: { type: Mixed, default: null },
    issue: { type: Mixed, default: null },
    completedAt: { type: Mixed, default: null },
  },
  schemaOptions(),
);
export const Delivery = model('Delivery', deliverySchema);
