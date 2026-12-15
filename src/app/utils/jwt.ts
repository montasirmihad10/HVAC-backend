import jwt, { type SignOptions } from 'jsonwebtoken';

import config from '../config';
import type { JwtPayload } from '../interface/global';

export const createToken = (payload: JwtPayload): string =>
  jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as SignOptions['expiresIn'],
  });

/** Returns the payload, or null for a missing/expired/invalid token. */
export const verifyToken = (token: string): JwtPayload | null => {
  try {
    return jwt.verify(token, config.jwt.secret) as JwtPayload;
  } catch {
    return null;
  }
};
