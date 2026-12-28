import { databaseOptions } from '../src/config/database.js';
import { migrate } from './migrations.js';

const connection = databaseOptions(process.env);
try {
  const files = await migrate(connection);
  console.log(files.length ? 'Applied ' + files.join(', ') : 'Schema is current.');
} catch (error) {
  const code = error instanceof Error && 'code' in error ? error.code : 'unknown';
  console.error('Migration failed. Check MySQL, credentials and migration history.', code);
  process.exitCode = 1;
}
