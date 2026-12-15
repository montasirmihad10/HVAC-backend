import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { AddressController } from './address.controller';
import { saveAddressSchema } from './address.validation';

const router = Router();

router.use(auth());
router.get('/', AddressController.list);
router.post('/', validateRequest({ body: saveAddressSchema }), AddressController.create);
router.put('/:id', validateRequest({ body: saveAddressSchema }), AddressController.update);
router.delete('/:id', AddressController.remove);

export const AddressRoutes = router;
