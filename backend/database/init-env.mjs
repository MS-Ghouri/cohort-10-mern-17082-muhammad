// @ts-check
import { isDeepStrictEqual, parseEnv } from 'node:util';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const path = new URL('../.env', import.meta.url);
const template = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
const local = template.replace(
  /^(DB_PASSWORD|TEST_DB_PASSWORD|JWT_SECRET)=.*$/gm,
  (_, key) => key + '=' + randomBytes(32).toString('hex'),
);
try {
  writeFileSync(path, local, { flag: 'wx', mode: 0o600 });
  console.log('Created backend/.env with separate local database passwords.');
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
  initializeSigningKey();
}

/** @returns {void} */
function initializeSigningKey() {
  const current = readFileSync(path, 'utf8');
  const settings = parseEnv(current);
  if (/^[a-f0-9]{64}$/i.test(settings.JWT_SECRET ?? '')) {
    console.log('Keeping existing backend/.env settings.');
    return;
  }
  const key = randomBytes(32).toString('hex');
  const assignment = 'JWT_SECRET=' + key;
  const expected = { ...settings, JWT_SECRET: key };
  let updated;
  if (settings.JWT_SECRET === undefined) {
    updated = current + '\n' + assignment + '\n';
  } else {
    // A line that looks like an assignment may be part of another quoted value.
    const candidates =
      /^[ \t]*(?:export[ \t]+)?JWT_SECRET[ \t]*=[ \t]*(?:"[^"]*"|'[^']*'|[^\r\n]*)/gm;
    for (const match of current.matchAll(candidates)) {
      const proposal =
        current.slice(0, match.index) + assignment + current.slice(match.index + match[0].length);
      if (isDeepStrictEqual({ ...parseEnv(proposal) }, expected)) {
        updated = proposal;
        break;
      }
    }
  }
  if (!updated || !isDeepStrictEqual({ ...parseEnv(updated) }, expected)) {
    throw new Error('Check the JWT_SECRET assignment. The environment file is unchanged.');
  }
  const temporary = new URL('../.env.' + randomUUID() + '.tmp', import.meta.url);
  try {
    writeFileSync(temporary, updated, { flag: 'wx', mode: 0o600, flush: true });
    if (readFileSync(path, 'utf8') !== current)
      throw new Error('Settings changed. Run db:init again.');
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
  console.log('Initialized a local signing key. Existing database settings were preserved.');
}
