import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../errors/ValidationError.js';

export function validate(source: 'body' | 'params' | 'query', schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(new ValidationError(result.error, source));
    // Express 5 exposes req.query as a getter. Keep parsed values in locals.
    res.locals[source] = result.data;
    next();
  };
}
