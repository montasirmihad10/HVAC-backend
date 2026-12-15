import { Router } from 'express';

import auth from '../../middlewares/auth';
import { authRateLimiter } from '../../middlewares/rateLimit';
import { upload } from '../../middlewares/upload';
import validateRequest from '../../middlewares/validateRequest';
import { messageTextSchema } from '../Support/support.route';
import { uploadBase64, uploadFiles } from '../Upload/upload.route';
import { AdminController as C } from './admin.controller';
import { Activity as ActivityModel, AdminQuote, AuditLog, DriverNote, ProofPhoto } from './admin.model';
import { auditTrail } from './auditTrail';
import { AdminAuthController } from './auth/adminAuth.controller';
import { adminChangePasswordSchema, adminForgotSchema, adminLoginSchema } from './auth/adminAuth.validation';
import { broadcastSchema } from './broadcast/broadcast.service';
import { crud } from './crud';
import { SupportTicket } from '../Support/support.model';

const router = Router();

/* ---------------------------------- Auth ---------------------------------- */
router.post(
  '/auth/login',
  authRateLimiter,
  validateRequest({ body: adminLoginSchema }),
  AdminAuthController.login,
);
router.post(
  '/auth/forgot',
  authRateLimiter,
  validateRequest({ body: adminForgotSchema }),
  AdminAuthController.forgot,
);
router.get('/auth/me', auth('admin'), AdminAuthController.me);
router.post(
  '/auth/change-password',
  auth('admin'),
  validateRequest({ body: adminChangePasswordSchema }),
  AdminAuthController.changePassword,
);

/* Everything below requires an admin token, and every write is audited. */
router.use(auth('admin'), auditTrail);

/* ---------------- Shared with the app (adapted collections) --------------- */
router.get('/products', C.listProducts);
router.post('/products', C.createProduct);
router.get('/products/:id/price-history', C.getPriceHistory);
router.patch('/products/:id', C.updateProduct);
router.delete('/products/:id', C.removeProduct);

router.get('/categories', C.listCategories);
router.post('/categories', C.createCategory);
router.patch('/categories/:id', C.updateCategory);
router.delete('/categories/:id', C.removeCategory);

router.get('/orders', C.listOrders);
router.get('/orders/:id', C.getOrder);
router.patch('/orders/:id', C.updateOrder);

router.get('/pricing-requests', C.listPricingRequests);
router.patch('/pricing-requests/:id', C.updatePricingRequest);

router.get('/contractors', C.listContractors);
router.post('/contractors', C.createContractor);
router.patch('/contractors/:id', C.updateContractor);
router.delete('/contractors/:id', C.removeContractor);

router.get('/drivers', C.listDrivers);
router.post('/drivers', C.createDriver);
router.patch('/drivers/:id', C.updateDriver);
router.delete('/drivers/:id', C.removeDriver);

/* --------------------------- Broadcast console ---------------------------- */
router.get('/notifications', C.listBroadcasts);
router.post('/notifications', validateRequest({ body: broadcastSchema }), C.createBroadcast);
router.delete('/notifications/:id', C.removeBroadcast);

/* ------------------------- Settings / analytics --------------------------- */
router.get('/settings', C.getSettings);
router.put('/settings', C.updateSettings);
router.get('/stats', C.stats);

/* --------------------------------- Uploads -------------------------------- */
router.post('/uploads', upload.single('file'), uploadFiles);
router.post('/uploads/base64', uploadBase64);

/* ------------------------------ Support replies --------------------------- */
router.post('/support-tickets/:id/messages', validateRequest({ body: messageTextSchema }), C.replyToTicket);

/* ---------------------- Admin-owned collections (CRUD) -------------------- */
const mount = (
  path: string,
  model: Parameters<typeof crud>[0],
  prefix: string,
  { readonly = false, list }: { readonly?: boolean; list?: ReturnType<typeof crud>['list'] } = {},
) => {
  const c = crud(model, prefix);
  router.get(path, list ?? c.list);
  if (readonly) return;
  router.post(path, c.create);
  router.patch(`${path}/:id`, c.update);
  router.delete(`${path}/:id`, c.remove);
};

mount('/quotes', AdminQuote, 'q');
// Lists merge the driver app's records (from deliveries) with admin-entered ones.
mount('/driver-notes', DriverNote, 'dn', { list: C.listDriverNotes });
mount('/proof-photos', ProofPhoto, 'pp', { list: C.listProofPhotos });
mount('/support-tickets', SupportTicket, 'st');
mount('/activity', ActivityModel, 'a', { readonly: true });
mount('/audit-logs', AuditLog, 'al', { readonly: true });

export const AdminRoutes = router;
