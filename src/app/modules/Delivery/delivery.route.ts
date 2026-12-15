import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { DeliveryController as C } from './delivery.controller';
import {
  createDeliverySchema,
  etaSchema,
  issueSchema,
  proofSchema,
  statusSchema,
} from './delivery.validation';

const router = Router();
const driver = auth('driver');

router.get('/', auth(), C.list);
router.get('/:id', auth(), C.get);
router.post('/', driver, validateRequest({ body: createDeliverySchema }), C.create);
router.post('/:id/claim', driver, C.claim);
router.patch('/:id/status', driver, validateRequest({ body: statusSchema }), C.updateStatus);
router.patch('/:id/eta', driver, validateRequest({ body: etaSchema }), C.updateEta);
router.post('/:id/proof', driver, validateRequest({ body: proofSchema }), C.submitProof);
router.post('/:id/issue', driver, validateRequest({ body: issueSchema }), C.reportIssue);

export const DeliveryRoutes = router;
