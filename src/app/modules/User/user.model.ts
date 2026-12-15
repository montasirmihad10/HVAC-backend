import { Schema, model, type InferSchemaType } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const Mixed = Schema.Types.Mixed;

/** Never serialized to any client. */
const PRIVATE_FIELDS = ['passwordHash', 'isDemo', 'otpCode', 'otpExpiresAt', 'otpAttempts'];

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    role: { type: String, enum: ['contractor', 'driver', 'admin'], required: true, index: true },
    name: String,
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: String,
    avatar: String,
    // contractor
    company: String,
    businessType: String,
    approval: { type: String, enum: ['Approved', 'Pending', 'Rejected'] },
    address: String,
    city: String,
    state: String,
    // driver
    vehicle: String,
    driverStatus: String,
    plate: String,
    zone: String,
    completedDeliveries: Number,
    rating: Number,
    notificationPreferences: { type: Mixed, default: null },
    // auth-only
    passwordHash: { type: String, default: null },
    isDemo: { type: Boolean, default: false },
    otpCode: { type: String, default: null },
    otpExpiresAt: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
  },
  schemaOptions(...PRIVATE_FIELDS),
);

export type TUser = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
export type UserDocument = InstanceType<typeof User>;
