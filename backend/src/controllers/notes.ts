import { Router, json, type RequestHandler } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors/AppError.js';
import { validate } from '../middleware/validate.js';
import type { Session } from '../services/auth.js';
import type { NoteService } from '../services/notes.js';
import { requireTrustedWrite } from '../middleware/auth.js';
import {
  collectionSchema,
  createNoteSchema,
  updateNoteSchema,
  deleteNoteSchema,
  listNotesQuerySchema,
  noteIdParamSchema,
  type PageQuery,
} from '../validation/schemas.js';

export function noteRoutes(notes: NoteService, logger: Logger, origins: string[]) {
  const router = Router();
  router.use((req, res, next) => {
    const session: Session = res.locals.session;
    // A different tab may have changed the cookie since this workspace opened.
    const expected = req.get('X-Notesify-Session');
    if (expected !== undefined && expected !== session.id) {
      return next(new AppError(401, 'Sign in again'));
    }
    next();
  });

  router.get('/', validate('query', listNotesQuerySchema), async (req, res, next) => {
    try {
      const { userId }: Session = res.locals.session;
      const query: PageQuery = res.locals.query;
      const page = await notes.list(userId, query);
      logger.info(
        { requestId: req.id, userId, page: query.page, count: page.data.length },
        'Listed notes',
      );
      res.json(page);
    } catch (error) {
      next(error);
    }
  });
  router.get('/:id', validate('params', noteIdParamSchema), async (req, res, next) => {
    try {
      const { userId }: Session = res.locals.session;
      const { id }: { id: number } = res.locals.params;
      const note = await notes.read(userId, id);
      logger.info({ requestId: req.id, userId }, 'Opened note');
      res.json({ status: 'success', data: { note } });
    } catch (error) {
      next(error);
    }
  });
  // The session cookie authenticates the user. Match the open tab before changing data.
  const sameTab: RequestHandler = (req, _res, next) => {
    if (!req.get('X-Notesify-Session'))
      return next(new AppError(400, 'Session identifier required'));
    next();
  };
  // Up to one million characters, including multibyte text and JSON escapes.
  const trusted = requireTrustedWrite(origins);
  const parseNote = json({ limit: '12mb' });
  router.post(
    '/collections',
    trusted,
    sameTab,
    json({ limit: '1kb' }),
    validate('body', collectionSchema),
    async (req, res) => {
      const { userId }: Session = res.locals.session;
      await notes.addCollection(userId, res.locals.body.name);
      logger.info({ requestId: req.id, userId }, 'Created collection');
      res.status(204).end();
    },
  );
  const validId = validate('params', noteIdParamSchema);
  router.post(
    '/',
    trusted,
    sameTab,
    parseNote,
    validate('body', createNoteSchema),
    async (req, res) => {
      const { userId }: Session = res.locals.session;
      const note = await notes.create(userId, res.locals.body);
      logger.info({ requestId: req.id, userId }, 'Created note');
      res.status(201).json({ status: 'success', data: { note } });
    },
  );
  router.put(
    '/:id',
    validId,
    trusted,
    sameTab,
    parseNote,
    validate('body', updateNoteSchema),
    async (req, res) => {
      const { userId }: Session = res.locals.session;
      const note = await notes.update(userId, res.locals.params.id, res.locals.body);
      logger.info({ requestId: req.id, userId }, 'Updated note');
      res.json({ status: 'success', data: { note } });
    },
  );
  router.delete(
    '/:id',
    validId,
    trusted,
    sameTab,
    json({ limit: '1kb' }),
    validate('body', deleteNoteSchema),
    async (req, res) => {
      const { userId }: Session = res.locals.session;
      await notes.remove(userId, res.locals.params.id, res.locals.body.expectedRevision);
      logger.info({ requestId: req.id, userId }, 'Deleted note');
      res.status(204).end();
    },
  );
  return router;
}
