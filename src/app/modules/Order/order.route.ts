import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { OrderController } from './order.controller';
import { createOrderSchema } from './order.validation';

const router = Router();

router.use(auth('contractor', 'driver'));
router.get('/', OrderController.listOrders);
router.post('/', validateRequest({ body: createOrderSchema }), OrderController.createOrder);
router.get('/:id', OrderController.getOrder);

export const OrderRoutes = router;
