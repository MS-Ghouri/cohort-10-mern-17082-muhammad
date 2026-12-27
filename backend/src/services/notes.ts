import type { Pool } from 'mysql2/promise';
import { AppError } from '../errors/AppError.js';
import { noteRepository } from '../repositories/notes.js';
import type { ApiSuccess, Note, NoteSummary } from '../types/api.js';
import type { PageQuery } from '../validation/schemas.js';

export function notePreview(content: string): string {
  const characters = Array.from(content.replace(/\s+/gu, ' ').trim());
  return characters.length <= 160 ? characters.join('') : characters.slice(0, 159).join('') + '…';
}

export function noteService(pool: Pool) {
  return {
    async list(userId: number, query: PageQuery): Promise<ApiSuccess<NoteSummary[]>> {
      const notes = noteRepository(pool, userId);
      const [rows, total] = await Promise.all([notes.list(query), notes.count()]);
      const { page, limit } = query;
      return {
        status: 'success',
        data: rows.map(({ content, ...summary }) => ({
          ...summary,
          preview: notePreview(content),
        })),
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },
    async read(userId: number, id: number): Promise<Note> {
      const note = await noteRepository(pool, userId).find(id);
      if (!note) throw new AppError(404, 'Note not found');
      return note;
    },
  };
}

export type NoteService = ReturnType<typeof noteService>;
