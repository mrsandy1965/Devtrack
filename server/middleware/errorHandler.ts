import { Request, Response, NextFunction } from 'express';

const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction): void => {
  // body-parser and similar set status on client mistakes such as malformed JSON
  let statusCode: number = err.statusCode || err.status || 500;
  let message: string = err.message;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e: any) => e.message).join(', ');
  } else if (err.code === 11000) {
    statusCode = 409;
    message = `That ${Object.keys(err.keyValue || { value: 1 })[0]} is already taken`;
  }

  if (statusCode >= 500) {
    console.error('[Unexpected Error]', err);
    // Internal details stay in the log
    if (!err.isOperational) message = 'Something went wrong on our side. Please try again.';
  }

  res.status(statusCode).json({ success: false, message, ...(err.code === 'UPGRADE_REQUIRED' && { code: err.code }) });
};

export default errorHandler;
