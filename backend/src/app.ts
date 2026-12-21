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
  logger: Logger;
  healthCheck?: () => Promise<void>;
}

export function createApp({ config, logger, healthCheck = async () => {} }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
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
  app.use(cors({ origin: config.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', async (_req, res) => {
    await healthCheck();
    // Liveness only in Phase 1; database readiness is added in Phase 2.
    res.json({ status: 'success', data: { service: 'notes-api', status: 'ok' } });
  });
  app.use((_req, _res, next) => next(new AppError(404, 'Route not found')));
  app.use(createErrorHandler(logger));
  return app;
}
