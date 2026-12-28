import { existsSync } from 'node:fs';
import { migrate } from '../database/migrations.js';
import { databaseOptions, databasePool } from '../src/config/database.js';
if (existsSync('.env')) process.loadEnvFile('.env');

// Never reuse the application database, credentials or host for integration tests.
export const options = databaseOptions({
  DB_HOST: '127.0.0.1',
  DB_PORT: process.env.TEST_DB_PORT ?? '3308',
  DB_NAME: 'notesify_test',
  DB_USER: 'notesify_test',
  DB_PASSWORD: process.env.TEST_DB_PASSWORD,
});

export async function openTestDatabase() {
  await migrate(options);
  return databasePool(options);
}
