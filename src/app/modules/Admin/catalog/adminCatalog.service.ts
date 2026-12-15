/** Admin product/category management over the SAME collections the app reads. */
import httpStatus from 'http-status';

import AppError from '../../../errors/AppError';
import {
  adminCategoryToCanonical,
  adminProductToCanonical,
  categoryToAdmin,
  productToAdmin,
} from '../../../utils/adapters';
import { nowIso, randomId } from '../../../utils/helpers';
import { Category, Product } from '../../Catalog/catalog.model';

type Any = Record<string, any>;

export const AdminCatalogService = {
  async listProducts() {
    return (await Product.find().sort({ created: -1 })).map((p) => productToAdmin(p.toJSON()));
  },

  async createProduct(input: Any) {
    const id = input.id ?? randomId('p');
    const doc = await Product.findOneAndUpdate(
      { id },
      { $set: { ...adminProductToCanonical(input), id }, $setOnInsert: { specs: [] } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
    );
    return productToAdmin(doc!.toJSON());
  },

  /** A price change is recorded in the product's price history (newest first, max 50). */
  async updateProduct(id: string, patch: Any, by: string) {
    const existing = await Product.findOne({ id });
    if (!existing) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
    const canonical = adminProductToCanonical(patch);
    if ('price' in canonical && canonical.price !== existing.price) {
      canonical.priceHistory = [
        { at: nowIso(), price: canonical.price, by },
        ...(existing.priceHistory ?? []),
      ].slice(0, 50);
    }
    existing.set(canonical);
    await existing.save();
    return productToAdmin(existing.toJSON());
  },

  async getPriceHistory(id: string) {
    const doc = await Product.findOne({ id }, { priceHistory: 1 }).lean();
    if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
    return doc.priceHistory ?? [];
  },

  async removeProduct(id: string) {
    await Product.deleteOne({ id });
    return { id };
  },

  async listCategories() {
    return (await Category.find().sort({ name: 1 })).map((c) => categoryToAdmin(c.toJSON()));
  },

  async createCategory(input: Any) {
    const id = input.id ?? randomId('cat');
    const doc = await Category.findOneAndUpdate(
      { id },
      { $set: { ...adminCategoryToCanonical(input), id } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
    );
    return categoryToAdmin(doc!.toJSON());
  },

  async updateCategory(id: string, patch: Any) {
    const doc = await Category.findOneAndUpdate(
      { id },
      { $set: adminCategoryToCanonical(patch) },
      { returnDocument: 'after', runValidators: true },
    );
    if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'Category not found');
    return categoryToAdmin(doc.toJSON());
  },

  async removeCategory(id: string) {
    await Category.deleteOne({ id });
    return { id };
  },
};
