import { Schema, model } from 'mongoose';

import { schemaOptions } from '../../utils/schema';

const Mixed = Schema.Types.Mixed;

const productSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    brand: { type: String, required: true },
    categoryId: { type: String, required: true, index: true },
    model: { type: String, required: true },
    capacity: String,
    seerRating: String,
    fuelType: String,
    efficiency: String,
    warranty: String,
    dimensions: String,
    weight: String,
    price: { type: Number, default: null },
    availability: String,
    image: String,
    exclusive: { type: Boolean, default: false },
    rating: Number,
    reviews: Number,
    description: String,
    specs: { type: Mixed, default: [] },
    // admin-managed (ignored by the mobile app)
    systemType: { type: String, default: null },
    stock: { type: Number, default: null },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    updatedAt: { type: String, default: null },
    priceHistory: { type: Mixed, default: [] }, // { at, price, by }[]
  },
  schemaOptions(),
);
productSchema.index({ name: 'text', brand: 'text', model: 'text' });
export const Product = model('Product', productSchema);

const categorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    icon: String,
    blurb: String,
    group: { type: String, default: 'Regular Systems' },
    active: { type: Boolean, default: true },
    productCount: { type: Number, default: 0 },
  },
  schemaOptions(),
);
export const Category = model('Category', categorySchema);
