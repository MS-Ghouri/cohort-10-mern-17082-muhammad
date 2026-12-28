import { expect } from 'chai';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';

function fixture(healthCheck: () => Promise<void> = async () => {}) {
  const lines: string[] = [];
  const config = loadConfig({ NODE_ENV: 'test' });
  const logger = createLogger(config, {
    write: (line: string) => {
      lines.push(line);
    },
  });
  return { app: createApp({ config, logger, healthCheck }), lines, logger };
}

describe('HTTP foundation', () => {
  it('serves liveness without claiming database readiness', async () => {
    const { app } = fixture();
    const res = await request(app).get('/api/live').expect(200);
    expect(res.body).to.deep.equal({
      status: 'success',
      data: { service: 'notes-api', status: 'ok' },
    });
    expect(res.headers['x-powered-by']).to.equal(undefined);
    expect(res.headers['x-content-type-options']).to.equal('nosniff');
  });
  it('generates distinct request IDs instead of trusting incoming values', async () => {
    const { app } = fixture();
    const one = await request(app).get('/api/health').set('X-Request-Id', 'untrusted');
    const two = await request(app).get('/api/health');
    expect(one.headers['x-request-id']).to.match(/^[0-9a-f-]{36}$/);
    expect(one.headers['x-request-id']).not.to.equal(two.headers['x-request-id']);
  });
  it('returns a consistent 404 response', async () => {
    const { app } = fixture();
    const res = await request(app).get('/api/missing').expect(404);
    expect(res.body).to.deep.equal({ status: 'error', message: 'Route not found' });
  });
  it('keeps liveness available when database readiness fails', async () => {
    const { app, lines } = fixture(async () => {
      throw new Error('sensitive-internal-detail');
    });
    await request(app).get('/api/live').expect(200);
    const res = await request(app).get('/api/health').expect(503);
    expect(res.body).to.deep.equal({ status: 'error', message: 'Database unavailable' });
    expect(JSON.stringify(res.body)).not.to.contain('stack');
    expect(lines.join('')).not.to.contain('sensitive-internal-detail');
  });
  it('handles malformed JSON without leaking parser bodies to logs', async () => {
    const { app, lines } = fixture();
    const res = await request(app)
      .post('/api/missing')
      .set('Content-Type', 'application/json')
      .send('{"password":"private-body",')
      .expect(400);
    expect(res.body.message).to.equal('Invalid JSON body');
    expect(lines.join('')).not.to.contain('private-body');
  });
  it('returns 415 for unsupported charsets and content encodings', async () => {
    const { app, lines } = fixture();
    for (const headers of [
      { 'Content-Type': 'application/json; charset=iso-8859-1' },
      { 'Content-Type': 'application/json', 'Content-Encoding': 'unsupported' },
    ]) {
      await request(app)
        .post('/api/auth/login')
        .set(headers)
        .send('{"password":"secret-body"}')
        .expect(415, { status: 'error', message: 'Unsupported request encoding' });
    }
    expect(lines.join('')).not.to.contain('secret-body');
  });
  it('enforces the JSON request-size boundary', async () => {
    const { app } = fixture();
    const res = await request(app)
      .post('/api/missing')
      .send({ content: 'x'.repeat(1_050_000) })
      .expect(413);
    expect(res.body.message).to.equal('Request body is too large');
  });
  it('allows the configured browser origin', async () => {
    const { app } = fixture();
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).to.equal('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).to.equal('true');
  });
  it('logs request completion without credentials, note bodies, or query values', async () => {
    const { app, lines } = fixture();
    await request(app)
      .post('/api/missing?token=query-secret')
      .set('Authorization', 'Bearer header-secret')
      .set('Cookie', 'token=cookie-secret')
      .send({ content: 'private-note-body', password: 'body-secret' });
    const output = lines.join('');
    for (const secret of [
      'query-secret',
      'header-secret',
      'cookie-secret',
      'private-note-body',
      'body-secret',
    ])
      expect(output).not.to.contain(secret);
    expect(output).to.contain('responseTime');
    expect(output).to.contain('/api/missing');
  });
  it('redacts structured sensitive fields if explicitly logged', () => {
    const { logger, lines } = fixture();
    logger.info({
      password: 'secret-one',
      token: 'secret-two',
      body: { password: 'secret-three' },
    });
    const output = lines.join('');
    expect(output).to.contain('[REDACTED]');
    for (const secret of ['secret-one', 'secret-two', 'secret-three'])
      expect(output).not.to.contain(secret);
  });
});
