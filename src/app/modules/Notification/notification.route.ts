import { Router } from 'express';

import auth from '../../middlewares/auth';
import { NotificationController } from './notification.controller';

const router = Router();

router.use(auth());
router.get('/', NotificationController.list);
router.patch('/read-all', NotificationController.markAllRead);
router.patch('/:id/read', NotificationController.markRead);

export const NotificationRoutes = router;
