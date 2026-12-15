import type { Request, Response } from 'express';

import catchAsync from '../../utils/catchAsync';
import { BroadcastService } from './broadcast/broadcast.service';
import { AdminCatalogService as Catalog } from './catalog/adminCatalog.service';
import { AdminOrdersService as Orders } from './orders/adminOrders.service';
import { DeliveryRecordsService as Records } from './orders/deliveryRecords.service';
import { AdminPeopleService as People } from './people/adminPeople.service';
import { SettingsService } from './system/settings.service';
import { getStats } from './system/stats.service';
import { replyToTicket } from './system/supportReply.service';

const id = (req: Request) => String(req.params.id);

/** `send(fn)` → a handler that responds with `fn(req)`'s result (status 200 by default). */
const send = (fn: (req: Request) => Promise<unknown>, status = 200) =>
  catchAsync(async (req: Request, res: Response) => {
    res.status(status).json(await fn(req));
  });

export const AdminController = {
  // catalog
  listProducts: send(() => Catalog.listProducts()),
  createProduct: send((req) => Catalog.createProduct(req.body ?? {}), 201),
  updateProduct: send((req) => Catalog.updateProduct(id(req), req.body ?? {}, req.user!.email)),
  getPriceHistory: send((req) => Catalog.getPriceHistory(id(req))),
  removeProduct: send((req) => Catalog.removeProduct(id(req))),
  listCategories: send(() => Catalog.listCategories()),
  createCategory: send((req) => Catalog.createCategory(req.body ?? {}), 201),
  updateCategory: send((req) => Catalog.updateCategory(id(req), req.body ?? {})),
  removeCategory: send((req) => Catalog.removeCategory(id(req))),

  // orders & pricing requests
  listOrders: send(() => Orders.listOrders()),
  getOrder: send((req) => Orders.getOrder(id(req))),
  updateOrder: send((req) => Orders.updateOrder(id(req), req.body ?? {})),
  listPricingRequests: send(() => Orders.listPricingRequests()),
  updatePricingRequest: send((req) => Orders.updatePricingRequest(id(req), req.body ?? {})),

  // people
  listContractors: send(() => People.listContractors()),
  listProofPhotos: send(() => Records.listProofPhotos()),
  listDriverNotes: send(() => Records.listDriverNotes()),

  createContractor: send((req) => People.createContractor(req.body ?? {}), 201),
  updateContractor: send((req) => People.updateContractor(id(req), req.body ?? {})),
  removeContractor: send((req) => People.removeContractor(id(req))),
  listDrivers: send(() => People.listDrivers()),
  createDriver: send((req) => People.createDriver(req.body ?? {}), 201),
  updateDriver: send((req) => People.updateDriver(id(req), req.body ?? {})),
  removeDriver: send((req) => People.removeDriver(id(req))),

  // broadcasts, settings, stats, support
  listBroadcasts: send(() => BroadcastService.list()),
  createBroadcast: send((req) => BroadcastService.create(req.body), 201),
  removeBroadcast: send((req) => BroadcastService.remove(id(req))),
  getSettings: send(() => SettingsService.get()),
  updateSettings: send((req) => SettingsService.update(req.body ?? {})),
  stats: send(() => getStats()),
  replyToTicket: send((req) => replyToTicket(id(req), req.body.text), 201),
};
