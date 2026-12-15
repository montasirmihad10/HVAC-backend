import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { QuoteController } from './quote.controller';
import { submitQuoteSchema } from './quote.validation';

const router = Router();

router.use(auth());
router.get('/', QuoteController.list);
router.post('/', validateRequest({ body: submitQuoteSchema }), QuoteController.submit);
router.get('/:id', QuoteController.get);
router.post('/:id/accept', QuoteController.accept);

export const QuoteRoutes = router;
