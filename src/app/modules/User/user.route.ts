import { Router } from 'express';

import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { UserController } from './user.controller';
import { notificationPreferencesSchema, updateProfileSchema } from './user.validation';

const router = Router();

router.use(auth());
router.get('/', UserController.getProfile);
router.put('/', validateRequest({ body: updateProfileSchema }), UserController.updateProfile);
router.get('/notification-preferences', UserController.getNotificationPreferences);
router.put(
  '/notification-preferences',
  validateRequest({ body: notificationPreferencesSchema }),
  UserController.updateNotificationPreferences,
);

export const ProfileRoutes = router;
