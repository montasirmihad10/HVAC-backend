import fs from 'fs/promises';
import path from 'path';
import httpStatus from 'http-status';

import config from '../../config';
import AppError from '../../errors/AppError';
import { EXT_BY_MIME, MAX_IMAGE_BYTES, UPLOAD_DIR, uniqueImageName } from '../../middlewares/upload';

type ReqLike = { protocol: string; get: (h: string) => string | undefined };

/** Absolute URL for a stored file, so the mobile <Image> can load it. */
export const publicUrl = (req: ReqLike, filename: string) =>
  `${config.publicUrl ?? `${req.protocol}://${req.get('host')}`}/uploads/${filename}`;

/** Persist a base64 image data URI to UPLOAD_DIR; returns the file name. */
export async function saveDataUri(dataUri: string): Promise<string> {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUri);
  const ext = m && EXT_BY_MIME[m[1]];
  if (!m || !ext) throw new AppError(httpStatus.BAD_REQUEST, 'Not a valid base64 image data URI');
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_IMAGE_BYTES)
    throw new AppError(httpStatus.REQUEST_ENTITY_TOO_LARGE, 'Image is too large');
  const name = uniqueImageName(ext);
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return name;
}
