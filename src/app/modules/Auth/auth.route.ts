import { Router } from 'express';

import auth from '../../middlewares/auth';
import { authRateLimiter } from '../../middlewares/rateLimit';
import validateRequest from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  requestDeleteSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from './auth.validation';

const router = Router();

router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), AuthController.login);
router.post('/register', authRateLimiter, validateRequest({ body: registerSchema }), AuthController.register);
router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  AuthController.forgotPassword,
);
router.post(
  '/verify-otp',
  authRateLimiter,
  validateRequest({ body: verifyOtpSchema }),
  AuthController.verifyOtp,
);
router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  AuthController.resetPassword,
);
router.post(
  '/request-delete',
  authRateLimiter,
  validateRequest({ body: requestDeleteSchema }),
  AuthController.requestDelete,
);

router.get('/me', auth(), AuthController.me);
router.post(
  '/change-password',
  auth(),
  validateRequest({ body: changePasswordSchema }),
  AuthController.changePassword,
);
router.delete('/delete-account', auth(), AuthController.deleteAccount);
router.post('/delete-account', auth(), AuthController.deleteAccount);

export const AuthRoutes = router;
