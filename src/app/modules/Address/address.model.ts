import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const addressSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    label: String,
    line1: String,
    city: String,
    state: String,
    zip: String,
    contactName: String,
    contactPhone: String,
    isDefault: { type: Boolean, default: false },
  },
  schemaOptions('userId'),
);
export const AddressModel = model('Address', addressSchema);
