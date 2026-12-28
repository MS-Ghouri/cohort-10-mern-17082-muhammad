import { expect } from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { AppError } from '../src/errors/AppError.js';

function fixture() {
  const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  const auth = {
    authenticate: sinon.stub().resolves({ id: 'current', userId: 17 }),
    login: sinon.stub(),
    register: sinon.stub(),
    profile: sinon.stub(),
    logout: sinon.stub(),
  };
  const notes = {
    read: sinon.stub(),
    list: sinon.stub(),
    create: sinon.stub(),
    update: sinon.stub(),
    remove: sinon.stub(),
    addCollection: sinon.stub(),
  };
  const app = createApp({
    config,
    logger: createLogger(config),
    auth,
    notes,
    healthCheck: async () => {},
  });
  return { api: request(app), auth, notes };
}

describe('Controllers with stub services', () => {
  it('passes the session owner and parsed note ID to the service', async () => {
    const { api, notes } = fixture();
    const note = { id: 12, title: 'Sketches' };
    notes.read.resolves(note);
    await api.get('/api/notes/12').expect(200, { status: 'success', data: { note } });
    sinon.assert.calledOnceWithExactly(notes.read, 17, 12);
  });
  it('rejects invalid pagination before asking for any data', async () => {
    const { api, notes } = fixture();
    await api.get('/api/notes?page=0').expect(400);
    sinon.assert.notCalled(notes.list);
  });
  it('keeps missing notes private when a service rejects', async () => {
    const { api, notes } = fixture();
    notes.read.rejects(new AppError(404, 'Note not found'));
    await api.get('/api/notes/12').expect(404, { status: 'error', message: 'Note not found' });
  });
  it('does not revoke a newer session from a stale tab', async () => {
    const { api, auth } = fixture();
    const response = await api
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-Notesify', 'web')
      .send({ sessionId: 'stale' })
      .expect(409);
    sinon.assert.notCalled(auth.logout);
    expect(response.headers).not.to.have.property('set-cookie');
  });
  it('does not return a profile after failed authentication', async () => {
    const { api, auth } = fixture();
    auth.authenticate.rejects(new AppError(401, 'Sign in again'));
    await api.get('/api/users/me').expect(401);
    sinon.assert.notCalled(auth.profile);
  });
});
