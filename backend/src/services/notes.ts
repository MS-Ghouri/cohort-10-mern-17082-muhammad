import type { Pool } from 'mysql2/promise';
import { AppError } from '../errors/AppError.js';
import { noteRepository } from '../repositories/notes.js';
import type { ApiSuccess, Note, NoteSummary } from '../types/api.js';
import type { CreateNoteInput, PageQuery, UpdateNoteInput } from '../validation/schemas.js';
import { cleanRichText, richExcerpt } from './richText.js';

function prepare<T extends UpdateNoteInput>(input: T): T {
  if (input.format !== 'html' || input.content === undefined) return input;
  return { ...input, content: cleanRichText(input.content) };
}

export function notePreview(content: string): string {
  const characters = Array.from(content.replace(/\s+/gu, ' ').trim());
  return characters.length <= 160 ? characters.join('') : characters.slice(0, 159).join('') + '…';
}

export function noteService(pool: Pool) {
  async function read(userId: number, id: number): Promise<Note> {
    const note = await noteRepository(pool, userId).find(id);
    if (!note) throw new AppError(404, 'Note not found');
    return note.format === 'html' ? { ...note, content: cleanRichText(note.content) } : note;
  }
  return {
    read,
    async list(userId: number, query: PageQuery): Promise<ApiSuccess<NoteSummary[]>> {
      const notes = noteRepository(pool, userId);
      const [rows, total] = await Promise.all([notes.list(query), notes.count()]);
      const { page, limit } = query;
      return {
        status: 'success',
        data: rows.map(({ content, format, ...summary }) => ({
          ...summary,
          preview: notePreview(format === 'html' ? richExcerpt(content) : content),
        })),
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },
    async create(userId: number, input: CreateNoteInput) {
      const id = await noteRepository(pool, userId).create(prepare(input));
      return read(userId, id);
    },
    async update(userId: number, id: number, input: UpdateNoteInput) {
      const updated = await noteRepository(pool, userId).update(id, prepare(input));
      if (!updated) throw new AppError(404, 'Note not found');
      return read(userId, id);
    },
    async remove(userId: number, id: number) {
      const removed = await noteRepository(pool, userId).remove(id);
      if (!removed) throw new AppError(404, 'Note not found');
    },
  };
}

export type NoteService = ReturnType<typeof noteService>;
