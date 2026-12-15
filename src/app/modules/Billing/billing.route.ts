import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { BillingController as C } from './billing.controller';
import { addPaymentMethodSchema } from './billing.validation';

const router = Router();

router.use(auth());
router.get('/payment-methods', C.listPaymentMethods);
router.post('/payment-methods', validateRequest({ body: addPaymentMethodSchema }), C.addPaymentMethod);
router.patch('/payment-methods/:id/default', C.setDefaultPaymentMethod);
router.delete('/payment-methods/:id', C.deletePaymentMethod);
router.get('/invoices', C.listInvoices);
router.post('/invoices/:id/pay', C.payInvoice);

export const BillingRoutes = router;
