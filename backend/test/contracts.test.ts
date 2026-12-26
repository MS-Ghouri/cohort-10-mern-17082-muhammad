import type { ApiError } from '../src/types/api.js';
import { expect } from 'chai';
import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { databaseOptions } from '../src/config/database.js';
import { loadConfig } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { validate } from '../src/middleware/validate.js';
import { createErrorHandler } from '../src/middleware/errorHandler.js';
import {
  createNoteSchema,
  updateNoteSchema,
  noteIdParamSchema,
  listNotesQuerySchema,
  registerSchema,
  loginSchema,
} from '../src/validation/schemas.js';

const logger = createLogger({ LOG_LEVEL: 'silent' });
describe('API contracts', () => {
  it('requires a database password without printing credentials', () => {
    expect(() => databaseOptions({})).to.throw('DB_PASSWORD');
    expect(() => databaseOptions({ DB_PORT: 'invalid', DB_PASSWORD: 'private' })).to.throw(
      /^Invalid database settings: DB_PORT\. See backend\/.env.example$/,
    );
  });
  it('normalizes identity, preserving the password exactly', () => {
    const password = ' Sample123 ';
    expect(
      registerSchema.parse({ name: '  Ali ', email: ' ALI@example.org ', password }),
    ).to.deep.equal({ name: 'Ali', email: 'ali@example.org', password });
  });
  it('checks password strength at registration and the bcrypt byte limit on both forms', () => {
    const user = { name: 'Ali', email: 'ali@example.org' };
    for (const password of ['short1', '12345678', 'abcdefgh', 'A1' + 'é'.repeat(36)]) {
      expect(registerSchema.safeParse({ ...user, password }).success).to.equal(false);
    }
    expect(registerSchema.safeParse({ ...user, password: 'A1' + 'é'.repeat(35) }).success).to.equal(
      true,
    );
    expect(loginSchema.safeParse({ email: user.email, password: 'é'.repeat(37) }).success).to.equal(
      false,
    );
  });
  it('validates note length in code points and prevents the client assigning ownership', () => {
    expect(createNoteSchema.parse({ title: '  Hello  ' })).to.deep.equal({ title: 'Hello' });
    expect(createNoteSchema.safeParse({ title: '📝'.repeat(255) }).success).to.equal(true);
    for (const value of [
      { title: '  ' },
      { title: 'a'.repeat(256) },
      { title: 'x', user_id: 7 },
      { title: 'x', content: 'a'.repeat(1000001) },
    ]) {
      expect(createNoteSchema.safeParse(value).success).to.equal(false);
    }
    expect(createNoteSchema.safeParse({ title: '📝'.repeat(256) }).success).to.equal(false);
    expect(
      createNoteSchema.safeParse({ title: 'a', content: 'x'.repeat(1000000) }).success,
    ).to.equal(true);
    expect(updateNoteSchema.safeParse({}).success).to.equal(false);
    expect(updateNoteSchema.parse({ content: '' })).to.deep.equal({ content: '' });
  });
  it('converts decimal URL values and rejects ambiguous IDs and page sizes', () => {
    expect(listNotesQuerySchema.parse({})).to.deep.equal({ page: 1, limit: 10 });
    expect(listNotesQuerySchema.parse({ page: '2', limit: '50' })).to.deep.equal({
      page: 2,
      limit: 50,
    });
    expect(listNotesQuerySchema.safeParse({ limit: '51' }).success).to.equal(false);
    expect(noteIdParamSchema.parse({ id: '12' })).to.deep.equal({ id: 12 });
    for (const id of ['0', '1.5', '-1', '1e2', '4294967296', ['1']]) {
      expect(noteIdParamSchema.safeParse({ id }).success).to.equal(false);
    }
  });
  it('validates route inputs and returns only the first error per field', async () => {
    const app = express();
    app.use(express.json());
    app.post('/example', validate('body', registerSchema), (_req, res) => res.sendStatus(204));
    app.get(
      '/example/:id',
      validate('params', noteIdParamSchema),
      validate('query', listNotesQuerySchema),
      (_req, res) => res.json(res.locals),
    );
    app.use(createErrorHandler(logger));
    const res = await request(app)
      .post('/example')
      .send({ name: 'Jo', email: 'wrong', password: 'SECRET' })
      .expect(400);
    const failure: ApiError = res.body;
    expect(failure.errors?.map((error) => error.field)).to.deep.equal(['email', 'password']);
    expect(res.text).not.to.include('SECRET');
    await request(app)
      .get('/example/3?page=2')
      .expect(200, { params: { id: 3 }, query: { page: 2, limit: 10 } });
  });
  it('keeps async programming errors separate from validation failures', async () => {
    const app = express();
    app.get('/failure', async () => {
      throw new Error('private details');
    });
    app.use(createErrorHandler(logger));
    await request(app)
      .get('/failure')
      .expect(500, { status: 'error', message: 'Something went wrong' });
  });
  it('serves the documented limits and response codes in development', async () => {
    const app = createApp({ logger, config: loadConfig({}), healthCheck: async () => {} });
    interface Spec {
      paths: {
        '/health': { get: { responses: Record<string, unknown> } };
        '/notes': { get: { parameters: [unknown, { schema: { maximum: number } }] } };
      };
      components: {
        schemas: {
          Register: { properties: { password: { pattern: string } } };
          Title: { maxLength: number };
          Content: { maxLength: number };
          UpdateNote: { minProperties: number };
        };
      };
    }
    const { body }: { body: Spec } = await request(app).get('/api/openapi.json').expect(200);
    const pattern = new RegExp(body.components.schemas.Register.properties.password.pattern);
    for (const password of ['\nAbc1234', '12345678', 'abcdefgh']) {
      expect(pattern.test(password)).to.equal(
        registerSchema.safeParse({ name: 'Ali', email: 'ali@example.org', password }).success,
      );
    }
    expect(body.paths['/health'].get.responses).to.have.keys('200', '503');
    expect(body.components.schemas.Title.maxLength).to.equal(255);
    expect(body.components.schemas.Content.maxLength).to.equal(1000000);
    expect(body.paths['/notes'].get.parameters[1].schema.maximum).to.equal(50);
    expect(body.components.schemas.UpdateNote.minProperties).to.equal(1);
    await request(app).get('/api/docs/').expect(200);
  });
  it('does not mount local Swagger UI in production', async () => {
    const app = createApp({
      logger,
      config: loadConfig({ NODE_ENV: 'production' }),
      healthCheck: async () => {},
    });
    await request(app).get('/api/docs/').expect(404);
  });
});
