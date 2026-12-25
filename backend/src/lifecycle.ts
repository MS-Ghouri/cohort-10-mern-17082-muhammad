import type { Server } from 'node:http';
import type { Logger } from 'pino';

export function createShutdown(
  server: Server,
  logger: Logger,
  exit: (code: number) => void = process.exit,
  timeoutMs = 10_000,
  closeDatabase?: () => Promise<void>,
) {
  let closing = false;
  return (reason: string, code = 0): void => {
    if (closing) return;
    closing = true;
    logger.info({ reason }, 'Stopping HTTP server');
    const timeout = setTimeout(() => {
      logger.error('Shutdown timed out');
      server.closeAllConnections();
      exit(1);
    }, timeoutMs);
    timeout.unref();
    server.close(async (error?: Error) => {
      if (closeDatabase) {
        try {
          await closeDatabase();
        } catch {
          logger.error('Database close failed');
          code = 1;
        }
      }
      clearTimeout(timeout);
      if (error) logger.error('HTTP server close failed');
      exit(error ? 1 : code);
    });
  };
}
