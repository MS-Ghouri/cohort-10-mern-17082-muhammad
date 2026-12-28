import cookieParser from 'cookie-parser';
import { noteRoutes } from './controllers/notes.js';
import { requireSession } from './middleware/auth.js';
import type { NoteService } from './services/notes.js';
import { accountRoutes } from './controllers/auth.js';
import type { AuthService } from './services/auth.js';
import { installApiDocs } from './config/apiDocs.js';
import { BlockList, isIPv6 } from 'node:net';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { AppConfig } from './config/env.js';
import { AppError } from './errors/AppError.js';
import { createErrorHandler } from './middleware/errorHandler.js';

interface AppOptions {
  config: AppConfig;
  auth?: AuthService;
  notes?: NoteService;
  logger: Logger;
  healthCheck: () => Promise<void>;
}

export function createApp({ config, logger, healthCheck, auth, notes }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  if (config.NODE_ENV === 'production') {
    // The same-host proxy must overwrite X-Forwarded-For with its client address.
    // Node matches IPv4-mapped IPv6 addresses against the same IPv4 rule.
    const localProxy = new BlockList();
    localProxy.addAddress('127.0.0.1');
    localProxy.addAddress('::1', 'ipv6');
    app.set(
      'trust proxy',
      (ip: string, hop: number) => hop === 0 && localProxy.check(ip, isIPv6(ip) ? 'ipv6' : 'ipv4'),
    );
  }
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customLogLevel: (_req, res, error) =>
        error || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      serializers: {
        // No request body, arbitrary headers, query strings, or response cookies are logged.
        req: (req) => ({ id: req.id, method: req.method, path: String(req.url).split('?')[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
        err: () => ({ type: 'RequestFailure' }),
      },
    }),
  );
  app.use(helmet());
  const origins = [config.CLIENT_ORIGIN];
  if (config.NODE_ENV === 'development')
    origins.push('http://127.0.0.1:5173', 'http://127.0.0.1:4173', 'http://localhost:4173');
  app.use(cors({ origin: origins, credentials: true }));
  app.use('/api/auth', express.json({ limit: '8kb' }));
  if (auth) {
    app.use('/api', cookieParser(), (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    });
    app.use('/api', accountRoutes(auth, origins, config.NODE_ENV === 'production', logger));
    if (notes) app.use('/api/notes', requireSession(auth), noteRoutes(notes, logger, origins));
  }
  app.use(express.json({ limit: '1mb' }));

  if (config.NODE_ENV !== 'production') installApiDocs(app);
  const live = { service: 'notes-api', status: 'ok' };
  app.get('/api/live', (_req, res) => res.json({ status: 'success', data: live }));
  app.get('/api/health', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await healthCheck();
      res.json({ status: 'success', data: { ...live, db: 'up' } });
    } catch {
      logger.warn({ requestId: req.id }, 'Database unavailable');
      res.status(503).json({ status: 'error', message: 'Database unavailable' });
    }
  });
  app.use((_req, _res, next) => next(new AppError(404, 'Route not found')));
  app.use(createErrorHandler(logger));
  return app;
}
