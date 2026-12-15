import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { CatalogService } from './catalog.service';

export const CatalogController = {
  listProducts: catchAsync(async (req: Request, res: Response) => {
    res.json(await CatalogService.listProducts(req.query));
  }),
  getProduct: catchAsync(async (req: Request, res: Response) => {
    res.json(await CatalogService.getProduct(String(req.params.id)));
  }),
  listCategories: catchAsync(async (_req: Request, res: Response) => {
    res.json(await CatalogService.listCategories());
  }),
};
