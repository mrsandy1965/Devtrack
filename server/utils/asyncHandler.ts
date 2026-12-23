import { Request, Response, NextFunction } from 'express';

type AsyncHandlerFn = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

const asyncHandler = (fn: AsyncHandlerFn) => (req: Request, res: Response, next: NextFunction): void => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;
