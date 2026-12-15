import crypto from 'crypto';

/** Collision-safe random id with a readable prefix: `act_lq2x9k_3f9a1c`. */
export const randomId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

export const nowIso = () => new Date().toISOString();

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive exact match (for emails). */
export const exactInsensitive = (s: string) => new RegExp(`^${escapeRegex(s.trim())}$`, 'i');

/** Mongo regex filter for a free-text search term (escaped, case-insensitive). */
export const containsInsensitive = (s: string) => ({ $regex: escapeRegex(s.trim()), $options: 'i' });

export const truncate = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
