import { noteRepository } from './repositories/notes.js';
import { noteService } from './services/notes.js';
import { authService } from './services/auth.js';
import { loadSigningKey } from './config/session.js';
import { databaseOptions, databasePool, checkDatabase } from './config/database.js';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createShutdown } from './lifecycle.js';

const config = loadConfig(process.env);
const logger = createLogger(config);
const pool = databasePool(databaseOptions(process.env));
const auth = authService(pool, loadSigningKey(process.env));
const app = createApp({
  config,
  logger,
  auth,
  notes: noteService((userId) => noteRepository(pool, userId)),
  healthCheck: () => checkDatabase(pool),
});
const server = app.listen(config.PORT, '127.0.0.1', () => {
  logger.info({ port: config.PORT }, 'Notesify API listening');
});
const shutdown = createShutdown(server, logger, process.exit, 10_000, () => pool.end());
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('unhandledRejection', () => {
  logger.fatal('Unhandled rejection');
  shutdown('unhandledRejection', 1);
});
process.once('uncaughtException', () => {
  logger.fatal('Uncaught exception');
  shutdown('uncaughtException', 1);
});
server.once('error', () => {
  logger.fatal('HTTP server failed to listen');
  process.exitCode = 1;
});
