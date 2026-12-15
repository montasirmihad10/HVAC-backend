export const USER_ROLE = {
  contractor: 'contractor',
  driver: 'driver',
  admin: 'admin',
} as const;

export type TUserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

/** Payload signed into every access token (unchanged since v1 so old tokens stay valid). */
export interface JwtPayload {
  userId: string;
  email: string;
  role: TUserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
