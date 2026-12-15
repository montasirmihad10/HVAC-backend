import { getMessaging } from './firebase';

/** FCM `data` must be a flat string map (and stay small). */
const toFcmData = (data?: Record<string, unknown>) => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data ?? {})) {
    if (v === undefined || v === null || typeof v === 'object') continue;
    out[k] = String(v);
  }
  return out;
};

/** Send to raw FCM tokens. Returns tokens FCM reports as dead, so callers can prune them. */
export async function sendFcm(
  tokens: string[],
  payload: { title: string; body: string; data?: Record<string, unknown> },
): Promise<{ sent: number; invalidTokens: string[] }> {
  const messaging = await getMessaging();
  if (!messaging || tokens.length === 0) return { sent: 0, invalidTokens: [] };

  const invalidTokens: string[] = [];
  let sent = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const res = await messaging.sendEachForMulticast({
      tokens: batch,
      notification: { title: payload.title, body: payload.body },
      data: toFcmData(payload.data),
    });
    sent += res.successCount;
    res.responses.forEach((r, idx) => {
      const code = r.error?.code;
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(batch[idx]);
      }
    });
  }
  return { sent, invalidTokens };
}
