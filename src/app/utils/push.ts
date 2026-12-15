/**
 * Device push. Expo tokens (the mobile app) go through Expo's push service,
 * which relays to FCM/APNs with the credentials configured in EAS. Any other
 * token is treated as a raw FCM token and sent via Firebase Admin when it is
 * configured. Push is always best-effort: it never throws.
 */
import { PushToken } from '../modules/Push/pushToken.model';
import { logger } from '../../logger/logger';
import { sendFcm } from './firebase/fcm';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const isExpoToken = (t: unknown): t is string =>
  typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);

/** Loose sanity check for a raw FCM registration token. */
export const isFcmToken = (t: unknown): t is string =>
  typeof t === 'string' && t.length > 100 && t.length < 4096 && /^[\w:-]+$/.test(t);

async function sendExpo(tokens: string[], payload: PushPayload): Promise<number> {
  const messages = tokens.map((to) => ({
    to,
    title: payload.title,
    body: payload.body,
    data: payload.data ?? {},
    sound: 'default',
  }));
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) logger.warn(`[push] Expo responded ${res.status}`);
  }
  return tokens.length;
}

/** Send to explicit tokens (Expo and/or FCM). */
export async function sendPush(tokens: string[], payload: PushPayload): Promise<{ sent: number }> {
  const unique = [...new Set(tokens)];
  const expo = unique.filter(isExpoToken);
  const fcm = unique.filter((t) => !isExpoToken(t));
  let sent = 0;
  try {
    if (expo.length) sent += await sendExpo(expo, payload);
    if (fcm.length) {
      const r = await sendFcm(fcm, payload);
      sent += r.sent;
      if (r.invalidTokens.length) await PushToken.deleteMany({ token: { $in: r.invalidTokens } });
    }
  } catch (err) {
    logger.error('[push] send failed', err);
  }
  return { sent };
}

/** Push to every registered device of the given users. */
export async function pushToUserIds(userIds: string[], payload: PushPayload) {
  if (!userIds.length) return { sent: 0 };
  const rows = await PushToken.find({ userId: { $in: userIds } }, { token: 1 }).lean();
  return sendPush(
    rows.map((r) => r.token),
    payload,
  );
}
