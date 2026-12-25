import { createPool, type ConnectionOptions, type Pool } from 'mysql2/promise';
import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);
const database = z.object({
  DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DB_PORT: port.default(3307),
  DB_USER: z.string().min(1).default('notesify'),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1).default('notesify'),
});

export function databaseOptions(env: NodeJS.ProcessEnv) {
  const result = database.safeParse(env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(
      'Invalid database settings: ' + fields.join(', ') + '. See backend/.env.example',
    );
  }
  const config = result.data;
  return {
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    database: config.DB_NAME,
    password: config.DB_PASSWORD,
    timezone: 'Z',
    charset: 'utf8mb4',
    connectTimeout: 3000,
  };
}

export function databasePool(options: ConnectionOptions): Pool {
  return createPool({ ...options, connectionLimit: 10, queueLimit: 30 });
}

export async function checkDatabase(pool: Pool) {
  // An empty database can answer SELECT 1 even when migrations have not run.
  await pool.query({
    sql: 'SELECT users.id, notes.title, sessions.expires_at FROM users JOIN notes ON notes.user_id = users.id JOIN sessions ON sessions.user_id = users.id LIMIT 0',
    timeout: 2500,
  });
}
