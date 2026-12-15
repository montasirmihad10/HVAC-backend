/**
 * Optional Firebase Admin (FCM) client.
 *
 * The Expo app's push goes through Expo's service and needs no Firebase secret.
 * Firebase is only used when FIREBASE_* credentials are set, to deliver to raw
 * FCM device tokens (e.g. a future bare/native or web client). It is loaded
 * lazily so the SDK costs nothing when not configured.
 */
import type { Messaging } from 'firebase-admin/messaging';

import config from '../../config';
import { logger } from '../../../logger/logger';

let messaging: Messaging | null | undefined;

export async function getMessaging(): Promise<Messaging | null> {
  if (messaging !== undefined) return messaging;
  if (!config.firebase.enabled) return (messaging = null);
  try {
    const { cert, getApps, initializeApp } = await import('firebase-admin/app');
    const { getMessaging: get } = await import('firebase-admin/messaging');
    const app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: config.firebase.projectId,
          clientEmail: config.firebase.clientEmail,
          privateKey: config.firebase.privateKey,
        }),
      });
    messaging = get(app);
    logger.info('[firebase] FCM ready');
  } catch (err) {
    logger.error('[firebase] init failed; FCM push disabled', err);
    messaging = null;
  }
  return messaging;
}
