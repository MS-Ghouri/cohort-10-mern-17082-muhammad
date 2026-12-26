import { AppError } from '../errors/AppError.js';
import type { LoginInput, RegisterInput } from '../validation/schemas.js';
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

  function signIn<Input extends LoginInput>(
    action: 'register' | 'login',
    authenticate: (input: Input) => ReturnType<AuthService['login']>,
  ): RequestHandler {
    return async (req, res) => {
      const input: Input = res.locals.body;
      const { token, user, expiresAt, sessionId } = await authenticate(input);
      res.cookie('token', token, { ...cookie, expires: new Date(expiresAt) });
      logger.info({ userId: user.id, requestId: req.id, action }, 'Signed in');
      res
        .status(action === 'register' ? 201 : 200)
        .json({ status: 'success', data: { user, expiresAt, sessionId } });
    };
  }
  router.post(
    '/auth/register',
    write,
    attempts,
    validate('body', registerSchema),
    signIn<RegisterInput>('register', auth.register),
  );
  router.post(
    '/auth/login',
    write,
    attempts,
    validate('body', loginSchema),
    signIn<LoginInput>('login', auth.login),
  );
  router.post('/auth/logout', write, guard, async (req, res) => {
    const session: Session = res.locals.session;
    if (req.body?.sessionId !== session.id) {
      throw new AppError(409, 'Your session changed. Refresh before logging out.');
    }
    await auth.logout(session);
    res.clearCookie('token', cookie);
    logger.info({ userId: session.userId, requestId: req.id }, 'Signed out');
    res.json({ status: 'success', data: null });
  });
  router.get('/users/me', guard, async (_req, res) => {
    const session: Session = res.locals.session;
    const data = await auth.profile(session);
    res.json({ status: 'success', data });
  });
  return router;
}
