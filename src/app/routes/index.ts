import { Router } from 'express';

import { AddressRoutes } from '../modules/Address/address.route';
import { AdminRoutes } from '../modules/Admin/admin.route';
import { AuthRoutes } from '../modules/Auth/auth.route';
import { BillingRoutes } from '../modules/Billing/billing.route';
import { CatalogRoutes } from '../modules/Catalog/catalog.route';
import { DeliveryRoutes } from '../modules/Delivery/delivery.route';
import { MessageRoutes } from '../modules/Message/message.route';
import { NotificationRoutes } from '../modules/Notification/notification.route';
import { OrderRoutes } from '../modules/Order/order.route';
import { PaymentRoutes } from '../modules/Payment/payment.route';
import { PushRoutes } from '../modules/Push/push.route';
import { QuoteRoutes } from '../modules/Quote/quote.route';
import { SupportRoutes } from '../modules/Support/support.route';
import { UploadRoutes } from '../modules/Upload/upload.route';
import { ProfileRoutes } from '../modules/User/user.route';

/** Mobile-app API. Every path here is unchanged from v1 so existing builds keep working. */
const moduleRoutes: { path: string; route: Router }[] = [
  { path: '/auth', route: AuthRoutes },
  { path: '/', route: CatalogRoutes }, // /products, /categories
  { path: '/orders', route: OrderRoutes },
  { path: '/quotes', route: QuoteRoutes },
  { path: '/deliveries', route: DeliveryRoutes },
  { path: '/notifications', route: NotificationRoutes },
  { path: '/profile', route: ProfileRoutes },
  { path: '/addresses', route: AddressRoutes },
  { path: '/billing', route: BillingRoutes },
  { path: '/payments', route: PaymentRoutes },
  { path: '/uploads', route: UploadRoutes },
  { path: '/push', route: PushRoutes },
  { path: '/support', route: SupportRoutes },
  { path: '/messages', route: MessageRoutes },
];

export const apiRouter = Router();
apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'goodr-api' });
});
for (const { path, route } of moduleRoutes) apiRouter.use(path, route);

export const adminRouter = AdminRoutes;
