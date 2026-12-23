class AppError extends Error {
  public readonly isOperational = true; // Distinguishes known errors from bugs

  constructor(message: string, public readonly statusCode: number, public readonly code?: string) {
    super(message);
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
