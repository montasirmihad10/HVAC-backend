import { Activity } from '../modules/Admin/admin.model';
import { logger } from '../../logger/logger';
import { nowIso, randomId } from './helpers';

/** Append to the admin dashboard's activity feed. Never fails the caller. */
export async function logActivity(entry: { actor: string; action: string; target: string; kind: string }) {
  try {
    await Activity.create({ id: randomId('act'), at: nowIso(), ...entry });
  } catch (err) {
    logger.warn('[activity] could not record activity', err);
  }
}
