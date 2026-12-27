import { randomBytes } from 'node:crypto';
import { openTestDatabase, options } from '../test/testDatabase.ts';

// Reuse the same isolated database selection as the API integration tests.
const pool = await openTestDatabase();
await pool.end();
Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: options.host,
  DB_USER: options.user,
  DB_PORT: String(options.port),
  DB_NAME: options.database,
  DB_PASSWORD: options.password,
  JWT_SECRET: randomBytes(32).toString('hex'),
  LOG_LEVEL: 'silent',
});
await import('../dist/server.js');
