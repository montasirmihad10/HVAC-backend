import { Router } from 'express';

import auth from '../../middlewares/auth';
import { CatalogController } from './catalog.controller';

const router = Router();

router.get('/products', auth(), CatalogController.listProducts);
router.get('/products/:id', auth(), CatalogController.getProduct);
router.get('/categories', auth(), CatalogController.listCategories);

export const CatalogRoutes = router;
