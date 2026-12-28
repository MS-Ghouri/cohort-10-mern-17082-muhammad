import { ValidationError } from '../errors/ValidationError.js';
import type { ApiError } from '../types/api.js';
import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors/AppError.js';

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    let status = 500;
    let message = 'Something went wrong';
    if (error instanceof AppError && error.statusCode >= 400 && error.statusCode < 500) {
      status = error.statusCode;
      message = error.message;
    } else if (typeof error === 'object' && error !== null && 'type' in error) {
      if (error.type === 'entity.parse.failed') {
        status = 400;
        message = 'Invalid JSON body';
      }
      if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
        status = 415;
        message = 'Unsupported request encoding';
      }
      if (error.type === 'entity.too.large') {
        status = 413;
        message = 'Request body is too large';
      }
    }
    // Do not log error objects for client failures: body-parser errors may contain raw bodies.
    const context = { requestId: req.id, statusCode: status };
    if (status >= 500) {
      // Keep code frames, not raw error messages/objects that might contain submitted data.
      const frames =
        error instanceof Error
          ? error.stack
              ?.split('\n')
              .filter((line) => /^\s+at /u.test(line))
              .join('\n')
          : undefined;
      logger.error(
        { ...context, errorType: error instanceof Error ? error.name : 'UnknownError', frames },
        'Request failed unexpectedly',
      );
    } else logger.warn(context, message);
    const body: ApiError = { status: 'error', message };
    if (error instanceof ValidationError) body.errors = error.errors;
    res.status(status).json(body);
  };
}
