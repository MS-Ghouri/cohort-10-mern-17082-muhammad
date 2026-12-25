import { Router, type CookieOptions, type RequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import type { Logger } from 'pino';
import type { AuthService, Session } from '../services/auth.js';
import { requireTrustedWrite, requireSession } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export function accountRoutes(
  auth: AuthService,
  origins: string[],
  secure: boolean,
  logger: Logger,
) {
  const router = Router();
  const cookie: CookieOptions = { httpOnly: true, sameSite: 'lax', path: '/', secure };
  const guard = requireSession(auth);
  const write = requireTrustedWrite(origins);
  const attempts = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Count successful signups too, so repeated account creation is bounded.
    message: { status: 'error', message: 'Too many attempts. Try again in 15 minutes.' },
  });
  router.use(cookieParser());
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  function signIn(action: 'register' | 'login'): RequestHandler {
    return async (req, res) => {
      const { token, user, expiresAt } = await auth[action](res.locals.body);
      res.cookie('token', token, { ...cookie, expires: new Date(expiresAt) });
      logger.info({ userId: user.id, requestId: req.id, action }, 'Signed in');
      res
        .status(action === 'register' ? 201 : 200)
        .json({ status: 'success', data: { user, expiresAt } });
    };
  }
  router.post(
    '/auth/register',
    write,
    attempts,
    validate('body', registerSchema),
    signIn('register'),
  );
  router.post('/auth/login', write, attempts, validate('body', loginSchema), signIn('login'));
  router.post('/auth/logout', write, guard, async (req, res) => {
    const session: Session = res.locals.session;
    await auth.logout(session);
    res.clearCookie('token', cookie);
    logger.info({ userId: session.userId, requestId: req.id }, 'Signed out');
    res.json({ status: 'success', data: null });
  });
  router.get('/users/me', guard, async (_req, res) => {
    const data = await auth.profile(res.locals.session);
    res.json({ status: 'success', data });
  });
  return router;
}
