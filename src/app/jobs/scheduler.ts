/**
 * Delivers scheduled admin broadcasts: a broadcast saved as 'scheduled' with a
 * future `at` is flipped to 'sent' once due, which fires the notification.
 */
import { AdminNotification } from '../modules/Admin/admin.model';
import { logger } from '../../logger/logger';
import { notify } from '../utils/notify';
import { rolesForAudience } from '../modules/Admin/broadcast/broadcast.utils';

async function sweep(): Promise<void> {
  const due = await AdminNotification.find({ status: 'scheduled', at: { $lte: new Date().toISOString() } });
  for (const doc of due) {
    // Claim atomically so two instances never send the same broadcast twice.
    const claimed = await AdminNotification.findOneAndUpdate(
      { id: doc.get('id'), status: 'scheduled' },
      { $set: { status: 'sent' } },
    );
    if (!claimed) continue;
    await notify({
      category: 'System',
      title: doc.get('title') ?? '',
      message: doc.get('body') ?? '',
      roles: rolesForAudience(doc.get('audience')),
    });
    logger.info(`[scheduler] delivered scheduled broadcast ${doc.get('id')}`);
  }
}

let timer: NodeJS.Timeout | null = null;

export function startScheduler(intervalMs = 60_000): void {
  if (timer) return;
  timer = setInterval(() => {
    sweep().catch((err) => logger.error('[scheduler] sweep failed', err));
  }, intervalMs);
  timer.unref();
}

export function stopScheduler(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
