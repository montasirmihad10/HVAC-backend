import { Router, type Request, type Response } from 'express';
import httpStatus from 'http-status';

import AppError from '../../errors/AppError';
import auth from '../../middlewares/auth';
import { upload } from '../../middlewares/upload';
import catchAsync from '../../utils/catchAsync';
import { publicUrl, saveDataUri } from './upload.service';

/** multipart upload → `{ url }` for one file or `{ urls }` for several. */
export const uploadFiles = catchAsync(async (req: Request, res: Response) => {
  if (req.file) return res.status(201).json({ url: publicUrl(req, req.file.filename) });
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length) return res.status(201).json({ urls: files.map((f) => publicUrl(req, f.filename)) });
  throw new AppError(httpStatus.BAD_REQUEST, 'No image file provided');
});

/** `{ image }` or `{ images: [] }` as base64 data URIs (the mobile app's format). */
export const uploadBase64 = catchAsync(async (req: Request, res: Response) => {
  const { image, images } = req.body ?? {};
  if (typeof image === 'string') {
    return res.status(201).json({ url: publicUrl(req, await saveDataUri(image)) });
  }
  if (Array.isArray(images) && images.length && images.length <= 10) {
    const names = await Promise.all(images.map((d: unknown) => saveDataUri(String(d))));
    return res.status(201).json({ urls: names.map((n) => publicUrl(req, n)) });
  }
  throw new AppError(httpStatus.BAD_REQUEST, 'No image data provided');
});

const router = Router();

router.use(auth());
router.post('/', upload.array('files', 10), uploadFiles);
router.post('/single', upload.single('file'), uploadFiles);
router.post('/base64', uploadBase64);

export const UploadRoutes = router;
