import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const quoteSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    /** Owner (the contractor who requested it). */
    userId: { type: String, index: true, default: null },
    contractorName: String,
    company: String,
    equipmentType: String,
    brandPreference: String,
    model: String,
    capacity: String,
    projectType: String,
    quantity: Number,
    jobSite: String,
    neededBy: String,
    notes: String,
    attachments: { type: Number, default: 0 },
    attachmentUrls: { type: [String], default: [] },
    submittedAt: String,
    updatedAt: String,
    status: { type: String, index: true },
    quotedPrice: { type: Number, default: null },
    supplierResponse: { type: String, default: null },
    expiresAt: { type: String, default: null },
    systemType: String,
    tonnage: String,
    furnaceBtu: String,
    coilWidth: String,
    efficiencyFuel: String,
    needDelivery: String,
    deliveryType: String,
    urgency: String,
  },
  schemaOptions(),
);
export const Quote = model('Quote', quoteSchema);
