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

describe('Private notes', () => {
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
      notes: noteService((userId) => noteRepository(pool, userId)),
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
    expect(latest).to.have.keys(
      'id',
      'title',
      'preview',
      'createdAt',
      'updatedAt',
      'category',
      'kind',
      'color',
      'state',
      'favorite',
      'pinned',
      'taskCount',
      'completed',
    );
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

  function write(method: 'post' | 'put' | 'delete', path = '', account = owner) {
    const call = request(app)[method]('/api/notes' + path);
    return call
      .set('Cookie', 'token=' + account.token)
      .set('Origin', 'http://localhost:5173')
      .set('X-Notesify', 'web')
      .set('X-Notesify-Session', account.sessionId);
  }
  async function deleteLatest(path: string) {
    try {
      const { body } = await get(path).expect(200);
      await write('delete', path)
        .send({ expectedRevision: body.data.note.revision })
        .expect(204, '');
    } catch (cause) {
      throw new Error('Could not remove the latest test note at ' + path, { cause });
    }
  }

  it('rejects an unversioned or stale deletion without losing a newer edit', async () => {
    try {
      const created = await write('post').send({ title: 'Draft' }).expect(201);
      const { id, revision } = created.body.data.note;
      const path = '/' + id;
      await write('put', path).send({ title: 'Newer edit' }).expect(200);
      await write('delete', path).send({}).expect(400);
      await write('delete', path).send({ expectedRevision: revision }).expect(409);
      expect((await get(path).expect(200)).body.data.note.title).to.equal('Newer edit');
      await deleteLatest(path);
    } catch (cause) {
      throw new Error('Failed to verify revision checks on permanent deletion', { cause });
    }
  });

  it('creates, edits, clears and permanently removes a note without logging its text', async () => {
    const created = await write('post').send({ title: '  Weekend plans  ' }).expect(201);
    const note = created.body.data.note;
    expect(note).to.include({ title: 'Weekend plans', content: '' });
    const path = '/' + note.id;
    const text = 'Private journal entry 📝\n<em>Literal text</em>';
    const edited = await write('put', path).send({ content: text }).expect(200);
    expect(Date.parse(edited.body.data.note.updatedAt)).to.be.greaterThan(
      Date.parse(note.updatedAt),
    );
    expect((await get(path)).body.data.note).to.include({ title: 'Weekend plans', content: text });
    expect((await get('')).body.data[0].id).to.equal(note.id);
    await write('put', path).send({ title: ' New title ', content: '' }).expect(200);
    expect((await get(path)).body.data.note).to.include({ title: 'New title', content: '' });
    await write('put', path).send({ content: '' }).expect(200);
    await deleteLatest(path);
    await get(path).expect(404);
    await write('delete', path).send({ expectedRevision: 1 }).expect(404);
    expect(logs.join(''))
      .not.to.include('Weekend plans')
      .and.not.to.include('Private journal entry');
  });
  it('protects other accounts from edits and deletions', async () => {
    const path = '/' + id;
    for (const method of ['put', 'delete'] as const) {
      const body = method === 'put' ? { title: 'Overwritten' } : { expectedRevision: 1 };
      const denied = await write(method, path, other).send(body).expect(404);
      await write(method, '/4294967295', other).send(body).expect(404, denied.body);
    }
    expect((await get(path)).body.data.note).to.include({ title: 'Confidential entry', content });
  });
  it('requires authentication, a trusted origin, a current tab and JSON', async () => {
    const body = { title: 'Private' };
    await request(app).post('/api/notes').send(body).expect(401);
    await write('post').set('Origin', 'https://example.org').send(body).expect(403);
    await write('put', '/' + id)
      .unset('X-Notesify')
      .send(body)
      .expect(403);
    await write('delete', '/' + id)
      .set('X-Notesify-Session', other.sessionId)
      .send({})
      .expect(401);
    await write('post').unset('X-Notesify-Session').send(body).expect(400);
    await write('post').type('text').send('invalid').expect(415);
    await write('delete', '/' + id)
      .send({ value: 'x'.repeat(1024) })
      .expect(413);
  });
  it('validates fields, IDs and the character limit independently of byte size', async () => {
    for (const body of [
      { title: '  ' },
      { title: 'x'.repeat(256) },
      { title: 'Title', userId: other.user.id },
      { title: 'Title', content: 'x'.repeat(1000001) },
    ]) {
      await write('post').send(body).expect(400);
    }
    await write('put', '/' + id)
      .send({})
      .expect(400);
    await write('put', '/0').send({ title: 'X' }).expect(400);
    const text = '🌿'.repeat(1000000);
    const created = await write('post').send({ title: 'Garden', content: text }).expect(201);
    expect(created.body.data.note.content === text).to.equal(true);
    const escaped = '\\ud83c\\udf3f'.repeat(1_000_000);
    const saved = await write('put', '/' + created.body.data.note.id)
      .type('json')
      .send('{"content":"' + escaped + '"}')
      .expect(200);
    expect(saved.body.data.note.content === text).to.equal(true);
    await write('delete', '/' + created.body.data.note.id)
      .send({ expectedRevision: saved.body.data.note.revision })
      .expect(204);
  });

  it('stores safe HTML, previews plain text and preserves explicit format boundaries', async () => {
    const content = '<p>Lake &amp; <strong>sky</strong><script>bad()</script></p>';
    const created = await write('post')
      .send({ title: 'Trip', format: 'html', content })
      .expect(201);
    const note = created.body.data.note;
    const path = '/' + note.id;
    expect(note).to.include({ format: 'html', content: '<p>Lake &amp; <strong>sky</strong></p>' });
    expect((await noteRepository(pool, owner.user.id).find(note.id))?.content).to.equal(
      note.content,
    );
    expect((await get('')).body.data[0].preview).to.equal('Lake & sky');
    await write('put', path).send({ title: 'New title' }).expect(200);
    expect((await get(path)).body.data.note).to.include({ format: 'html', content: note.content });
    await write('put', path).send({ content: '<b>literal</b>' }).expect(200);
    expect((await get(path)).body.data.note).to.include({
      format: 'text',
      content: '<b>literal</b>',
    });
    await write('put', path).send({ title: 'Other', format: 'html' }).expect(400);
    await write('put', path).send({ content: '<h2>Today</h2>', format: 'html' }).expect(200);
    expect((await get(path)).body.data.note).to.include({
      format: 'html',
      content: '<h2>Today</h2>',
    });
    await deleteLatest(path);
  });
  it('keeps collections, filtered counts, states and checklist items private', async () => {
    const name = 'Reading room';
    for (let i = 0; i < 2; i++) await write('post', '/collections').send({ name }).expect(204);
    await write('post', '/collections').send({ name: ' ' }).expect(400);
    const tasks = [
      { text: 'Borrow a 50% discount book', done: false },
      { text: 'Return it', done: true },
    ];
    const details = {
      title: 'Library',
      category: name,
      color: 'sage',
      kind: 'checklist',
      tasks,
      pinned: true,
      favorite: true,
    };
    const response = await write('post').send(details).expect(201);
    const path = '/' + response.body.data.note.id;
    expect(response.body.data.note.tasks).to.deep.equal(tasks);
    const filter = '?section=favorites&category=Reading%20room&kind=checklist&q=50%25&sort=title';
    const result = (await get(filter).expect(200)).body;
    expect(result.meta.total).to.equal(1);
    expect(result.data[0]).to.include({
      title: 'Library',
      kind: 'checklist',
      pinned: true,
      favorite: true,
      color: 'sage',
      category: name,
      taskCount: 2,
      completed: 1,
    });
    expect(result.data[0]).not.to.have.property('tasks');
    expect(result.workspace.collections).to.include(name);
    const hidden = (await get(filter, other).expect(200)).body;
    expect(hidden.workspace.collections).not.to.include(name);
    expect(hidden.meta.total).to.equal(0);
    await write('put', path, other).send({ state: 'trash' }).expect(404);
    await write('put', path).send({ pinned: false, favorite: false, state: 'archive' }).expect(200);
    expect((await get(filter)).body.meta.total).to.equal(0);
    expect((await get('?section=archive')).body.data[0]).to.include({
      pinned: false,
      favorite: false,
      state: 'archive',
    });
    await write('put', path).send({ state: 'trash' }).expect(200);
    expect((await get('?section=trash')).body.workspace.trash).to.equal(1);
    await write('put', path)
      .send({ state: 'active', kind: 'checklist', tasks: [{ text: 'Updated task', done: true }] })
      .expect(200);
    expect((await get(path)).body.data.note.tasks[0]).to.deep.equal({
      text: 'Updated task',
      done: true,
    });
    await deleteLatest(path);
    expect((await get('')).body.workspace.collections).to.include(name);
    expect(logs.join('')).not.to.include('Reading room').and.not.to.include('discount book');
  });
  it('filters before paging, sorts titles within pinned groups and finds formatted text', async () => {
    const ids = [];
    for (const [index, title] of ['Zulu', 'Alpha', 'Beta'].entries()) {
      const res = await write('post')
        .send({
          title,
          kind: ['idea', 'journal', 'meeting'][index],
          pinned: index === 0,
          category: 'Work',
          format: 'html',
          content: '<p>Fresh <strong>thought</strong></p>',
        })
        .expect(201);
      ids.push(res.body.data.note.id);
    }
    const filter = '?category=Work&sort=title&q=fresh%20thought&limit=2';
    const first = (await get(filter).expect(200)).body;
    expect(first.meta.total).to.equal(3);
    expect(first.data.map((n: { title: string }) => n.title)).to.deep.equal(['Zulu', 'Alpha']);
    expect((await get(filter + '&page=2')).body.data[0].title).to.equal('Beta');
    expect((await get('?q=%25')).body.meta.total).to.equal(0);
    for (const noteId of ids) await deleteLatest('/' + noteId);
  });
  it('searches visible HTML, distinct paragraphs and individual checklist strings', async () => {
    const created = await write('post')
      .send({
        title: 'Math',
        format: 'html',
        content: '<p>2 &lt; 3</p><p>Fresh</p><p>thought</p>',
        kind: 'checklist',
        tasks: [{ text: 'Buy "milk"', done: false }],
      })
      .expect(201);
    const path = '/' + created.body.data.note.id;
    try {
      for (const text of ['2 < 3', 'Fresh thought', 'Buy "milk"']) {
        const q = '?q=' + encodeURIComponent(text);
        const result = (await get(q).expect(200)).body;
        expect(result.meta.total).to.equal(1);
        expect(result.data[0].title).to.equal('Math');
        expect((await get(q, other)).body.meta.total).to.equal(0);
      }
      await write('put', path).send({ content: 'Other' }).expect(200);
      expect((await get('?q=Fresh%20thought')).body.meta.total).to.equal(0);
    } finally {
      await deleteLatest(path);
    }
  });
  it('rejects a stale checklist change without revealing another owner’s revision', async () => {
    const tasks = [{ text: 'First', done: false }];
    const created = await write('post')
      .send({ title: 'Shared tabs', kind: 'checklist', tasks })
      .expect(201);
    const { id, revision: expectedRevision } = created.body.data.note;
    const path = '/' + id;
    try {
      const latest = [...tasks, { text: 'Added elsewhere', done: false }];
      await write('put', path).send({ expectedRevision }).expect(400);
      await write('put', path)
        .send({ expectedRevision, kind: 'checklist', tasks: latest })
        .expect(200);
      const patch = { expectedRevision, kind: 'checklist', tasks: [{ text: 'First', done: true }] };
      await write('put', path, other).send(patch).expect(404);
      await write('put', path).send(patch).expect(409);
      expect((await get(path)).body.data.note.tasks).to.deep.equal(latest);
    } finally {
      await deleteLatest(path);
    }
  });
  it('rejects invalid note settings and unsupported filters', async () => {
    for (const body of [
      { color: 'red' },
      { category: ' ' },
      { kind: 'bad' },
      { tasks: [{ text: 'oops', done: true }] },
      { kind: 'checklist', tasks: [{ text: '', done: false }] },
      { pinned: 'true' },
      { favorite: 2 },
      { state: 'trash' },
    ]) {
      await write('post')
        .send({ title: 'Bad', ...body })
        .expect(400);
    }
    await write('put', '/' + id)
      .send({ kind: 'idea' })
      .expect(400);
    for (const query of ['?kind=bad', '?sort=unsafe', '?section=none', '?q=' + 'x'.repeat(121)])
      await get(query).expect(400);
  });
});
