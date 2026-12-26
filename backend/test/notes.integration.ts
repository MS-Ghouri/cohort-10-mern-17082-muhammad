import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'chai';
import request from 'supertest';
import type { Pool } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { authService } from '../src/services/auth.js';
import { noteService, notePreview } from '../src/services/notes.js';
import { noteRepository } from '../src/repositories/notes.js';
import { openTestDatabase } from './testDatabase.js';

describe('Private note reads', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let owner: { user: { id: number }; sessionId: string; token: string };
  let other: typeof owner;
  let id: number;
  const logs: string[] = [];
  const content = 'First\n  line  of 📝 notes ' + 'x'.repeat(1400);
  const email = randomUUID() + '@example.org';
  const second = randomUUID() + '@example.org';
  before(async () => {
    pool = await openTestDatabase();
    const auth = authService(pool, randomBytes(32));
    const logger = createLogger(
      { LOG_LEVEL: 'info' },
      {
        write: (line) => {
          logs.push(String(line));
        },
      },
    );
    app = createApp({
      config: loadConfig({ NODE_ENV: 'test' }),
      logger,
      auth,
      notes: noteService(pool),
      healthCheck: async () => {},
    });
    owner = await auth.register({ name: 'River', email, password: 'Test account9' });
    other = await auth.register({ name: 'Sky', email: second, password: 'Test account8' });
    const repo = noteRepository(pool, owner.user.id);
    for (let i = 1; i <= 10; i++) await repo.create({ title: 'Journal ' + i });
    id = await repo.create({ title: 'Confidential entry', content });
  });
  after(async () => {
    if (!pool) return;
    try {
      await pool.execute('DELETE FROM users WHERE email IN (?,?)', [email, second]);
    } finally {
      await pool.end();
    }
  });
  function get(path: string, account = owner) {
    return request(app)
      .get('/api/notes' + path)
      .set('Cookie', 'token=' + account.token);
  }
  it('requires authentication and rejects stale workspace sessions', async () => {
    await request(app).get('/api/notes').expect(401);
    await request(app)
      .get('/api/notes/' + id)
      .expect(401);
    await get('').set('X-Notesify-Session', other.sessionId).expect(401);
    await get('').set('X-Notesify-Session', owner.sessionId).expect(200);
  });
  it('lists ten summaries by default with deterministic pagination', async () => {
    const first = await get('').expect(200);
    expect(first.headers['cache-control']).to.equal('no-store');
    expect(first.body.meta).to.deep.equal({ page: 1, limit: 10, total: 11, totalPages: 2 });
    expect(first.body.data).to.have.length(10);
    const latest = first.body.data[0];
    expect(latest).to.have.keys('id', 'title', 'preview', 'createdAt', 'updatedAt');
    expect(latest.id).to.equal(id);
    expect(latest.preview).to.equal(notePreview(content));
    expect(Array.from(latest.preview)).to.have.length(160);
    expect(latest.preview).to.match(/^First line of 📝 notes x+…$/);
    const last = await get('?page=2').expect(200);
    expect(last.body.data).to.have.length(1);
    expect(last.body.data[0].title).to.equal('Journal 1');
    expect(last.body.data[0].preview).to.equal('');
    const beyond = await get('?limit=50&page=2').expect(200);
    expect(beyond.body.data).to.deep.equal([]);
    expect(beyond.body.meta.totalPages).to.equal(1);
  });
  it('returns full content only to its owner and does not log note text', async () => {
    const full = await get('/' + id).expect(200);
    expect(full.body.data.note).to.include({ id, content, title: 'Confidential entry' });
    expect(full.body.data.note).not.to.have.property('userId');
    const empty = await get('', other).expect(200);
    expect(empty.body.data).to.deep.equal([]);
    expect(empty.body.meta.total).to.equal(0);
    const denied = await get('/' + id, other).expect(404);
    await get('/4294967295', other).expect(404, denied.body);
    expect(logs.join(''))
      .not.to.include('Confidential entry')
      .and.not.to.include('First line')
      .and.not.to.include(owner.token);
  });
  it('rejects invalid pages, invalid IDs and attempts to select another owner', async () => {
    for (const value of [
      '?page=0',
      '?limit=51',
      '?userId=' + other.user.id,
      '?page=1&page=2',
      '/0',
      '/invalid',
      '/4294967296',
    ])
      await get(value).expect(400);
  });
});
