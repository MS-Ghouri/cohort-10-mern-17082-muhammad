import { AppError } from '../errors/AppError.js';
import type { noteRepository } from '../repositories/notes.js';
import type { Note, NoteSummary } from '../types/api.js';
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

export function noteService(forUser: (userId: number) => ReturnType<typeof noteRepository>) {
  async function read(userId: number, id: number): Promise<Note> {
    const note = await forUser(userId).find(id);
    if (!note) throw new AppError(404, 'Note not found');
    return note.format === 'html' ? { ...note, content: cleanRichText(note.content) } : note;
  }
  return {
    read,
    async addCollection(userId: number, name: string) {
      await forUser(userId).addCollection(name);
    },
    async list(userId: number, query: PageQuery) {
      const notes = forUser(userId);
      const [rows, total, workspace] = await Promise.all([
        notes.list(query),
        notes.count(query),
        notes.workspace(),
      ]);
      const { page, limit } = query;
      return {
        status: 'success',
        workspace,
        data: rows.map(
          ({ content, format, tasks, revision: _revision, ...summary }): NoteSummary => ({
            taskCount: tasks.length,
            completed: tasks.filter((t) => t.done).length,
            ...summary,
            preview: notePreview(
              tasks.length
                ? tasks
                    .slice(0, 4)
                    .map((t) => t.text)
                    .join(' · ')
                : format === 'html'
                  ? richExcerpt(content)
                  : content,
            ),
          }),
        ),
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },
    async create(userId: number, input: CreateNoteInput) {
      const id = await forUser(userId).create(prepare(input));
      return read(userId, id);
    },
    async update(userId: number, id: number, input: UpdateNoteInput) {
      const updated = await forUser(userId).update(id, prepare(input));
      if (!updated) {
        if (input.expectedRevision !== undefined && (await forUser(userId).find(id))) {
          throw new AppError(409, 'This note changed. Reload before saving.');
        }
        throw new AppError(404, 'Note not found');
      }
      return read(userId, id);
    },
    async remove(userId: number, id: number, expectedRevision: number) {
      const notes = forUser(userId);
      let exists: boolean;
      try {
        if (await notes.remove(id, expectedRevision)) return;
        exists = Boolean(await notes.find(id));
      } catch (cause) {
        throw new Error('Could not complete note deletion', { cause });
      }
      if (exists) throw new AppError(409, 'This note changed. Reload before deleting.');
      throw new AppError(404, 'Note not found');
    },
  };
}

export type NoteService = ReturnType<typeof noteService>;
