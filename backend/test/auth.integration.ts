import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'chai';
import type { Pool } from 'mysql2/promise';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { authService } from '../src/services/auth.js';
import { userRepository } from '../src/repositories/users.js';
import { noteRepository } from '../src/repositories/notes.js';
import { openTestDatabase } from './testDatabase.js';

describe('Authenticated accounts on MySQL', () => {
  let pool: Pool;
  const origin = 'http://localhost:5173';
  const password = 'My test pass9';
  const key = randomBytes(32);
  const logs: string[] = [];
  const logger = createLogger(
    { LOG_LEVEL: 'info' },
    {
      write: (line) => {
        logs.push(String(line));
      },
    },
  );
  function app(production = false) {
    return createApp({
      config: loadConfig({ NODE_ENV: production ? 'production' : 'test' }),
      logger,
      healthCheck: async () => {},
      auth: authService(pool, key),
    });
  }
  function post(server: ReturnType<typeof app>, action: string) {
    return request(server)
      .post('/api/auth/' + action)
      .set('Origin', origin)
      .set('X-Notesify', 'web');
  }
  let email: string;
  before(async () => {
    pool = await openTestDatabase();
  });
  beforeEach(() => {
    email = randomUUID() + '@example.org';
    logs.length = 0;
  });
  afterEach(async () => {
    await pool.execute('DELETE FROM users WHERE email=?', [email]);
  });
  after(async () => {
    await pool?.end();
  });

  it('registers, restores a private profile and invalidates a copied cookie on logout', async () => {
    const server = app();
    const registered = await post(server, 'register')
      .send({ email: email.toUpperCase(), name: '  River  ', password })
      .expect(201);
    const header = String(registered.headers['set-cookie']);
    expect(header).to.include('HttpOnly').and.include('SameSite=Lax').and.include('Path=/');
    const cookie = header.split(';')[0]!;
    const { user, expiresAt } = registered.body.data;
    expect(user).to.include({ name: 'River', email });
    expect(user).to.have.keys('id', 'email', 'name', 'createdAt');
    expect(Date.parse(expiresAt) - Date.now()).to.be.within(86390000, 86400000);
    const row = await userRepository(pool).findForLogin(email);
    expect(row?.password_hash).to.match(/^\$2[aby]\$11\$/);
    await noteRepository(pool, user.id).create({ title: 'Journal' });
    const me = await request(server).get('/api/users/me').set('Cookie', cookie).expect(200);
    expect(me.body.data).to.deep.equal({ user, expiresAt, noteCount: 1 });
    expect(me.headers['cache-control']).to.equal('no-store');
    const logout = await post(server, 'logout').set('Cookie', cookie).send({}).expect(200);
    expect(String(logout.headers['set-cookie'])).to.include('token=;');
    await request(server).get('/api/users/me').set('Cookie', cookie).expect(401);
    for (const privateValue of [cookie.slice(6), email, password, row!.password_hash]) {
      expect(logs.join('')).not.to.include(privateValue);
    }
  });

  it('rejects duplicates and uses identical messages for invalid credentials', async () => {
    const server = app();
    await post(server, 'register').send({ email, name: 'Lee', password }).expect(201);
    await post(server, 'register')
      .send({ email: email.toUpperCase(), name: 'Lee', password })
      .expect(409);
    const wrong = await post(server, 'login').send({ email, password: 'mistake' }).expect(401);
    await post(server, 'login')
      .send({ email: 'unknown@example.org', password })
      .expect(401, wrong.body);
    expect(wrong.body.message).to.equal('Invalid email or password');
    const signedIn = await post(server, 'login').send({ email, password }).expect(200);
    expect(signedIn.body.data.user.email).to.equal(email);
    const cookie = String(signedIn.headers['set-cookie']).split(';')[0]!;
    await pool.execute(
      'UPDATE sessions SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE user_id=?',
      [signedIn.body.data.user.id],
    );
    await request(server).get('/api/users/me').set('Cookie', cookie).expect(401);
  });

  it('requires a trusted browser origin and custom header, including logout', async () => {
    const server = app();
    await post(server, 'register').set('Origin', 'https://untrusted.example').send({}).expect(403);
    await request(server).post('/api/auth/logout').set('Origin', origin).send({}).expect(403);
    await post(server, 'login').type('form').send({ email }).expect(415);
    await post(server, 'logout').send({}).expect(401);
    await request(server).get('/api/users/me').expect(401);
    await request(server).get('/api/users/me').set('Cookie', 'token=invalid').expect(401);
  });
  it('limits repeated failures without restricting sign out', async () => {
    const server = app();
    for (let i = 0; i < 10; i++) await post(server, 'login').send({}).expect(400);
    await post(server, 'login').send({}).expect(429);
    await post(server, 'logout').send({}).expect(401);
  });
  it('rejects excessive auth payloads without echoing the submitted body', async () => {
    const server = app();
    const result = await post(server, 'login')
      .send({ email, password: 'private'.repeat(1500) })
      .expect(413);
    expect(result.text).not.to.include('private');
  });
  it('sets Secure on the production cookie', async () => {
    const result = await post(app(true), 'register')
      .send({ name: 'Lee', password, email })
      .expect(201);
    expect(String(result.headers['set-cookie'])).to.include('Secure');
  });
});
