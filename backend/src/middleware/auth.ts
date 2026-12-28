import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError.js';
import type { AuthService } from '../services/auth.js';

export function requireSession(auth: AuthService): RequestHandler {
  return async (req, res, next) => {
    res.locals.session = await auth.authenticate(req.cookies?.token);
    next();
  };
}

export function requireTrustedWrite(origins: string[]): RequestHandler {
  return (req, _res, next) => {
    const origin = req.get('Origin');
    if (!origin || !origins.includes(origin) || req.get('X-Notesify') !== 'web') {
      return next(new AppError(403, 'Request origin was not accepted.'));
    }
    if (!req.is('application/json')) return next(new AppError(415, 'Send a JSON request.'));
    next();
  };
}
