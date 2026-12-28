import { randomBytes, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { expect } from 'chai';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { noteRepository } from '../src/repositories/notes.js';
import { authService } from '../src/services/auth.js';
import { noteService } from '../src/services/notes.js';
import { openTestDatabase } from './testDatabase.js';

async function measure(name: string, fetchNote: () => Promise<void>) {
  const samples: number[] = [];
  await fetchNote();
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    await fetchNote();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const percentile = (p: number) => samples[Math.ceil(samples.length * p) - 1]!;
  process.stdout.write(
    name +
      ' (30 requests) p50 ' +
      percentile(0.5).toFixed(1) +
      ' ms, p95 ' +
      percentile(0.95).toFixed(1) +
      ' ms, max ' +
      percentile(1).toFixed(1) +
      ' ms\n',
  );
  return percentile(1);
}

it('lists and reads private notes in under 300 ms locally', async () => {
  const pool = await openTestDatabase();
  const email = randomUUID() + '@example.org';
  try {
    const auth = authService(pool, randomBytes(32));
    const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    const app = createApp({
      config,
      auth,
      logger: createLogger(config),
      healthCheck: async () => {},
      notes: noteService((id) => noteRepository(pool, id)),
    });
    const owner = await auth.register({ email, name: 'River', password: randomUUID() + 'Aa1' });
    const notes = noteRepository(pool, owner.user.id);
    let id = 0;
    for (let i = 1; i <= 100; i++) {
      id = await notes.create({
        title: 'Journal ' + i,
        content: '<p>Field notes with <strong>formatting</strong>.</p>'.repeat(20),
        format: 'html',
      });
    }
    const get = (path: string) =>
      request(app)
        .get('/api/notes' + path)
        .set('Cookie', 'token=' + owner.token)
        .set('X-Notesify-Session', owner.sessionId)
        .expect(200);
    const listMax = await measure('List', async () => {
      const { body } = await get('?page=1&limit=10');
      expect(body.data).to.have.length(10);
      expect(body.meta.total).to.equal(100);
    });
    const readMax = await measure('Read', async () => {
      const { body } = await get('/' + id);
      expect(body.data.note.id).to.equal(id);
    });
    expect(listMax, 'list maximum').to.be.lessThan(300);
    expect(readMax, 'read maximum').to.be.lessThan(300);
  } finally {
    try {
      await pool.execute('DELETE FROM users WHERE email=?', [email]);
    } finally {
      await pool.end();
    }
  }
});
