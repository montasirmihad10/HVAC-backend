import httpStatus from 'http-status';
import type { NextFunction, Request, Response } from 'express';

import AppError from '../errors/AppError';
import type { TUserRole } from '../interface/global';
import { User } from '../modules/User/user.model';
import catchAsync from '../utils/catchAsync';
import { verifyToken } from '../utils/jwt';
import { isSuspended } from '../utils/adapters';

const bearer = (req: Request) => {
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
};

/**
 * `auth()` → any signed-in user; `auth('admin')` / `auth('driver', 'contractor')`
 * → only those roles. The token's user must still exist (a deleted account's
 * token stops working immediately) and the role is read from the database,
 * not trusted from the token.
 */
const auth = (...roles: TUserRole[]) =>
  catchAsync(async (req: Request, _res: Response, next: NextFunction) => {
    const token = bearer(req);
    if (!token) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'No token provided').withCode('NO_TOKEN');
    }

    const decoded = verifyToken(token);
    if (!decoded?.userId) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid or expired token').withCode('SESSION_EXPIRED');
    }

    const user = await User.findOne(
      { id: decoded.userId },
      { id: 1, email: 1, role: 1, approval: 1, driverStatus: 1 },
    ).lean();
    if (!user) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'Account no longer exists').withCode('SESSION_EXPIRED');
    }
    if (user.role !== 'admin' && isSuspended(user)) {
      throw new AppError(httpStatus.FORBIDDEN, 'Your account has been suspended. Please contact GOODR support.').withCode('ACCOUNT_SUSPENDED');
    }

    const role = user.role as TUserRole;
    if (roles.length && !roles.includes(role)) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        roles.includes('admin') ? 'Admin access required' : 'You do not have access to this resource',
      ).withCode('FORBIDDEN');
    }

    req.user = { userId: user.id, email: user.email, role };
    next();
  });

export default auth;
