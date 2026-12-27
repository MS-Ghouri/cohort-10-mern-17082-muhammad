import { z } from 'zod';
import { cleanHtml } from '../richText';

const fields = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const pageSchema = z.object({
  status: z.literal('success'),
  data: z.array(fields.extend({ preview: z.string() })),
  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive().max(50),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});
const detailSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    note: fields.extend({ content: z.string(), format: z.enum(['text', 'html']).default('text') }),
  }),
});
export type NotePage = z.infer<typeof pageSchema>;
export type Note = z.infer<typeof detailSchema>['data']['note'];

export class NoteReadError extends Error {
  constructor(readonly status: number) {
    super('Could not load notes');
  }
}

export async function readNotes(
  page: number,
  id: string | undefined,
  sessionId: string,
  signal: AbortSignal,
) {
  if (id !== undefined && (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4294967295)) {
    throw new NoteReadError(404);
  }
  const path = id === undefined ? '?page=' + page : '/' + encodeURIComponent(id);
  try {
    const response = await fetch('/api/notes' + path, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
      headers: { 'X-Notesify-Session': sessionId },
    });
    if (!response.ok) throw new NoteReadError(response.status);
    const payload: unknown = await response.json();
    return id === undefined ? pageSchema.parse(payload) : detailSchema.parse(payload).data.note;
  } catch (error) {
    if (signal.aborted || error instanceof NoteReadError) throw error;
    throw new NoteReadError(0);
  }
}

export class NoteWriteError extends Error {
  constructor(readonly status: number) {
    super(
      status === 404
        ? 'This note is no longer available.'
        : status === 413
          ? 'This note is too large. Shorten it and try again.'
          : status === 400
            ? 'Check the title and content, then try again.'
            : 'Couldn’t complete this change. Please try again.',
    );
  }
}

async function writeNote(
  sessionId: string,
  method: 'POST' | 'PUT' | 'DELETE',
  id?: number,
  body: object = {},
) {
  const response = await fetch('/api/notes' + (id === undefined ? '' : '/' + id), {
    method,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Notesify': 'web',
      'X-Notesify-Session': sessionId,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new NoteWriteError(response.status);
  return response;
}

export async function saveNote(
  sessionId: string,
  draft: Pick<Note, 'title' | 'content' | 'format'>,
  id?: number,
) {
  const response = await writeNote(sessionId, id === undefined ? 'POST' : 'PUT', id, draft);
  const saved = detailSchema.parse(await response.json()).data.note;
  // Browser and server serializers use different spellings for breaks and entities.
  const sameContent =
    draft.format === 'html'
      ? cleanHtml(saved.content) === cleanHtml(draft.content)
      : saved.content === draft.content;
  if (
    (id !== undefined && id !== saved.id) ||
    saved.title !== draft.title ||
    saved.format !== draft.format ||
    !sameContent
  ) {
    throw new Error('Saved note does not match the draft');
  }
}

export async function deleteNote(sessionId: string, id: number) {
  const response = await writeNote(sessionId, 'DELETE', id);
  if (response.status !== 204) throw new Error('Deletion not confirmed');
}
