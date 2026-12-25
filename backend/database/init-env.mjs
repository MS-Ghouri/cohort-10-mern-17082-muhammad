import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const template = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const local = template.replace(
  /^(DB_PASSWORD|TEST_DB_PASSWORD)=.*$/gm,
  (_, key) => key + '=' + randomBytes(24).toString('hex'),
);
try {
  writeFileSync(new URL('../.env', import.meta.url), local, { flag: 'wx', mode: 0o600 });
  console.log('Created backend/.env with separate local database passwords.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Keeping backend/.env. Compare its keys with backend/.env.example.');
}
