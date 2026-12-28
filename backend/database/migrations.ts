import knex from 'knex';
import type { databaseOptions } from '../src/config/database.js';
import { fileURLToPath } from 'node:url';

export async function migrate(connection: ReturnType<typeof databaseOptions>): Promise<string[]> {
  const db = knex({ client: 'mysql2', connection, pool: { min: 0, max: 2 } });
  try {
    const [, files] = await db.migrate.latest({
      directory: fileURLToPath(new URL('./migrations/', import.meta.url)),
      loadExtensions: ['.ts'],
      disableTransactions: true,
    });
    return files;
  } finally {
    await db.destroy();
  }
}
