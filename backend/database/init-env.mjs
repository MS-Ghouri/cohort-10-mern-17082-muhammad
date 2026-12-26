import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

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
  initializeSigningKey();
}

function initializeSigningKey() {
  const path = new URL('../.env', import.meta.url);
  const current = readFileSync(path, 'utf8');
  if (!/^[a-f0-9]{64}$/i.test(parseEnv(current).JWT_SECRET ?? '')) {
    const key = 'JWT_SECRET=' + randomBytes(32).toString('hex');
    const assignment = /^[ \t]*(?:export[ \t]+)?JWT_SECRET[ \t]*=.*$/gm;
    const updated = current.match(assignment)
      ? current.replace(assignment, key)
      : current + '\n' + key + '\n';
    if (parseEnv(updated).JWT_SECRET !== key.slice('JWT_SECRET='.length)) {
      throw new Error('Check the JWT_SECRET assignment in backend/.env.');
    }
    writeFileSync(path, updated, { mode: 0o600 });
    console.log('Initialized a local signing key. Existing database settings were preserved.');
  } else {
    console.log('Keeping existing backend/.env settings.');
  }
}
