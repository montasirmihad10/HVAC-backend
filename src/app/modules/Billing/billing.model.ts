import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const paymentMethodSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    brand: String,
    last4: String,
    expMonth: Number,
    expYear: Number,
    holder: String,
    isDefault: { type: Boolean, default: false },
  },
  schemaOptions('userId'),
);
export const PaymentMethod = model('PaymentMethod', paymentMethodSchema);

const invoiceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true, default: null },
    orderId: String,
    description: String,
    amount: Number,
    status: String,
    issuedAt: String,
    dueAt: String,
    paidAt: { type: String, default: null },
    stripePaymentIntentId: { type: String, default: null },
  },
  schemaOptions('userId'),
);
export const Invoice = model('Invoice', invoiceSchema);
