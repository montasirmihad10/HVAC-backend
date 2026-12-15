import httpStatus from 'http-status';
import type { PipelineStage } from 'mongoose';

import AppError from '../../errors/AppError';
import { containsInsensitive } from '../../utils/helpers';
import { getPageParams, pageResult } from '../../utils/paginate';
import { clean } from '../../utils/schema';
import { Category, Product } from './catalog.model';

/** Sort stages for `?sort=` (nulls sort last for price, as before). */
const SORTS: Record<string, PipelineStage.FacetPipelineStage[]> = {
  'price-asc': [
    { $addFields: { _p: { $ifNull: ['$price', Number.MAX_SAFE_INTEGER] } } },
    { $sort: { _p: 1, id: 1 } },
  ],
  'price-desc': [
    { $addFields: { _p: { $ifNull: ['$price', Number.MIN_SAFE_INTEGER] } } },
    { $sort: { _p: -1, id: 1 } },
  ],
  name: [{ $sort: { name: 1, id: 1 } }],
  default: [{ $sort: { exclusive: -1, rating: -1, id: 1 } }],
};

export const CatalogService = {
  async listProducts(query: Record<string, unknown>) {
    const { search, categoryId, sort } = query as Record<string, string | undefined>;
    const paging = getPageParams(query);

    const match: Record<string, unknown> = {};
    if (categoryId) match.categoryId = String(categoryId);
    if (search) {
      const rx = containsInsensitive(String(search));
      match.$or = [{ name: rx }, { brand: rx }, { model: rx }];
    }

    const [result] = await Product.aggregate<{ items: Record<string, unknown>[]; total: { n: number }[] }>([
      { $match: match },
      {
        $facet: {
          items: [
            ...(SORTS[String(sort)] ?? SORTS.default),
            { $skip: paging.skip },
            { $limit: paging.limit },
            { $project: { _p: 0 } },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ]).collation({ locale: 'en', strength: 2 });

    const items = result.items.map((p) => clean(p));
    return pageResult(items, result.total[0]?.n ?? 0, paging);
  },

  async getProduct(id: string) {
    const product = await Product.findOne({ id });
    if (!product) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
    return product.toJSON();
  },

  async listCategories() {
    const rows = await Category.find().collation({ locale: 'en', strength: 2 }).sort({ name: 1 });
    return rows.map((c) => c.toJSON());
  },
};
