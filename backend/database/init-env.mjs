import { randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const template = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const local = template.replace(
  /^(DB_PASSWORD|TEST_DB_PASSWORD|JWT_SECRET)=.*$/gm,
  (_, key) => key + '=' + randomBytes(32).toString('hex'),
);
try {
  writeFileSync(new URL('../.env', import.meta.url), local, { flag: 'wx', mode: 0o600 });
  console.log('Created backend/.env with separate local database passwords.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  const path = new URL('../.env', import.meta.url);
  const current = readFileSync(path, 'utf8');
  if (!/^\s*JWT_SECRET\s*=/m.test(current)) {
    appendFileSync(path, '\nJWT_SECRET=' + randomBytes(32).toString('hex') + '\n');
    console.log('Added a local signing key. Existing database settings were preserved.');
  } else {
    console.log('Keeping existing backend/.env settings.');
  }
}
