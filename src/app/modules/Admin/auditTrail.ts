import type { NextFunction, Request, Response } from 'express';

import { logger } from '../../../logger/logger';
import { nowIso, randomId } from '../../utils/helpers';
import { AuditLog } from './admin.model';

const VERB: Record<string, string> = { POST: 'created', PUT: 'updated', PATCH: 'updated', DELETE: 'deleted' };

/** Record every successful admin write in the audit log (shown on the Audit Logs screen). */
export function auditTrail(req: Request, res: Response, next: NextFunction) {
  const verb = VERB[req.method];
  if (!verb) return next();
  res.on('finish', () => {
    if (res.statusCode >= 400 || !req.user) return;
    const [, collection = '', id = ''] = req.path.split('/');
    AuditLog.create({
      id: randomId('al'),
      admin: req.user.email,
      action: `${verb} ${collection.replace(/-/g, ' ')}`.trim(),
      entity: id || collection,
      at: nowIso(),
      ip: (req.ip ?? '').replace(/^::ffff:/, ''),
    }).catch((err) => logger.warn('[audit] could not record entry', err));
  });
  next();
}
