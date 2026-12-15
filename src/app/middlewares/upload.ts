import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';

import config from '../config';

import { randomId } from '../utils/helpers';

/**
 * Absolute path to the folder where uploaded images are stored.
 * Serverless functions can only write to the temp dir, and those files do not
 * persist between invocations — use object storage (S3/Cloudinary/Vercel Blob) there.
 */
export const UPLOAD_DIR = config.serverless
  ? path.join(os.tmpdir(), 'uploads')
  : path.join(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
};

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const uniqueImageName = (ext: string) => `${randomId('img')}.${ext}`;

/** Multer: images only, ≤10 MB each, ≤10 files, written to UPLOAD_DIR. */
export const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => cb(null, uniqueImageName(EXT_BY_MIME[file.mimetype] ?? 'jpg')),
  }),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 10 },
  fileFilter: (_req, file, cb) => cb(null, Boolean(EXT_BY_MIME[file.mimetype])),
});
