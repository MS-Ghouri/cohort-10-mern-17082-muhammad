import { options, openTestDatabase } from './testDatabase.js';
import { randomUUID } from 'node:crypto';
import { expect } from 'chai';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { migrate } from '../database/migrations.js';
import { checkDatabase } from '../src/config/database.js';
import { userRepository } from '../src/repositories/users.js';
import { noteRepository } from '../src/repositories/notes.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';

describe('MySQL storage', () => {
  let db: Pool;
  let owner: number;
  let other: number;
  const email = randomUUID() + '@example.org';

  before(async () => {
    db = await openTestDatabase();
    const [rows] = await db.query<RowDataPacket[]>('SELECT DATABASE() AS db');
    expect(rows[0]?.db).to.equal('notesify_test');
    const users = userRepository(db);
    owner = await users.create('Ali', email, 'test-hash');
    other = await users.create('Sara', randomUUID() + '@example.org', 'test-hash');
  });
  after(async () => {
    if (!db) return;
    try {
      for (const id of [owner, other])
        if (id) await db.execute('DELETE FROM users WHERE id=?', [id]);
    } finally {
      await db.end();
    }
  });
  it('sets UTC on each connection before application queries', async () => {
    const first = await db.getConnection();
    try {
      const second = await db.getConnection();
      try {
        for (const connection of [first, second]) {
          const [rows] = await connection.query<RowDataPacket[]>(
            'SELECT @@session.time_zone AS zone',
          );
          expect(rows[0]?.zone).to.equal('+00:00');
        }
      } finally {
        second.release();
      }
    } finally {
      first.release();
    }
  });
  it('can rerun migrations and serve readiness with the migrated schema', async () => {
    expect(await migrate(options)).to.deep.equal([]);
    const app = createApp({
      config: loadConfig({ NODE_ENV: 'test' }),
      logger: createLogger({ LOG_LEVEL: 'silent' }),
      healthCheck: () => checkDatabase(db),
    });
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.data.db).to.equal('up');
  });
  it('keeps credential fields private and enforces unique email', async () => {
    const users = userRepository(db);
    expect((await users.findForLogin(email))?.password_hash).to.equal('test-hash');
    const profile = await users.findPublic(owner);
    expect(profile).to.have.keys('id', 'name', 'email', 'createdAt');
    expect(profile?.createdAt).to.match(/Z$/);
    try {
      await users.create('Another', email.toUpperCase(), 'test-hash');
      expect.fail('Expected duplicate email');
    } catch (error) {
      expect(error).to.have.property('code', 'ER_DUP_ENTRY');
    }
  });
  it('isolates reads, lists, edits and deletes between two owners', async () => {
    const mine = noteRepository(db, owner);
    const theirs = noteRepository(db, other);
    const title = "Ali's 📝";
    const id = await mine.create({ title });
    expect(await mine.find(id)).to.include({ title, content: '' });
    expect(await theirs.find(id)).to.equal(undefined);
    expect(await theirs.update(id, { title: 'Wrong owner' })).to.equal(false);
    expect(await theirs.remove(id, 1)).to.equal(false);
    expect(await theirs.list({ page: 1, limit: 10 })).to.deep.equal([]);
    expect(await theirs.count()).to.equal(0);
    expect(await mine.update(id, { content: 'Saved' })).to.equal(true);
    expect(await mine.find(id)).to.include({ title, content: 'Saved' });
    expect(await mine.update(id, { title: 'Edited' })).to.equal(true);
    expect(await mine.find(id)).to.include({ title: 'Edited', content: 'Saved' });
    expect(await mine.remove(id, 1)).to.equal(false);
    expect(await mine.remove(id, 3)).to.equal(true);
    expect(await mine.find(id)).to.equal(undefined);
  });
  it('paginates in a stable order and cascades deletion only for the selected user', async () => {
    const users = userRepository(db);
    const id = await users.create('Test', randomUUID() + '@example.org', 'test-hash');
    const notes = noteRepository(db, id);
    const first = await notes.create({ title: 'First' });
    const second = await notes.create({ title: 'Second' });
    expect(await notes.count()).to.equal(2);
    expect((await notes.list({ page: 1, limit: 1 }))[0]?.id).to.equal(second);
    expect((await notes.list({ page: 2, limit: 1 }))[0]?.id).to.equal(first);
    await db.execute('DELETE FROM users WHERE id=?', [id]);
    expect(await notes.count()).to.equal(0);
    expect(await users.findPublic(owner)).to.have.property('id', owner);
    try {
      await notes.create({ title: 'Orphan' });
      expect.fail('Expected ownership constraint');
    } catch (error) {
      expect(error).to.have.property('code', 'ER_NO_REFERENCED_ROW_2');
    }
  });
});
