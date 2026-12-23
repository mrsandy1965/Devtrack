import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import UserRepository from '../repositories/UserRepository';
import { IUserDocument } from '../models/User';
import AppError from '../utils/AppError';
import asyncHandler from '../utils/asyncHandler';

declare global {
  namespace Express {
    interface Request {
      user: IUserDocument;
      /** The signed-in user's id, as a string. */
      userId: string;
    }
  }
}

export const protect = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Please sign in', 401);

  let claims: { id: string; v?: number };
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] }) as typeof claims;
  } catch {
    throw new AppError('Your session has expired. Please sign in again.', 401);
  }

  const user = await UserRepository.findById(claims.id);
  if (!user || user.tokenVersion !== (claims.v ?? 0)) {
    throw new AppError('Your session has expired. Please sign in again.', 401);
  }
  req.user = user;
  req.userId = String(user._id);
  next();
});
