import { Router } from 'express';
import type { Logger } from 'pino';
import { AppError } from '../errors/AppError.js';
import { validate } from '../middleware/validate.js';
import type { Session } from '../services/auth.js';
import type { NoteService } from '../services/notes.js';
import { listNotesQuerySchema, noteIdParamSchema, type PageQuery } from '../validation/schemas.js';

export function noteRoutes(notes: NoteService, logger: Logger) {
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
  return router;
}
