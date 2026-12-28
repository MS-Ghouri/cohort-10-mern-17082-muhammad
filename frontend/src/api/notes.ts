import { z } from 'zod';
import { cleanHtml } from '../richText';

export const kinds = ['text', 'checklist', 'idea', 'journal', 'meeting'] as const;
export const colors = ['ivory', 'sage', 'sand', 'clay'] as const;
export const initialWorkspace = {
  collections: ['Personal', 'Work', 'Ideas'],
  all: 0,
  favorites: 0,
  archive: 0,
  trash: 0,
};
const workspaceSchema = z.object({
  collections: z.array(z.string()),
  all: z.number(),
  favorites: z.number(),
  archive: z.number(),
  trash: z.number(),
});
export type WorkspaceData = z.infer<typeof workspaceSchema>;
const tasks = z.array(z.object({ text: z.string(), done: z.boolean() }));
const fields = z.object({
  category: z.string().default('Personal'),
  kind: z.enum(kinds).default('text'),
  color: z.enum(colors).default('ivory'),
  pinned: z.boolean().default(false),
  favorite: z.boolean().default(false),
  state: z.enum(['active', 'archive', 'trash']).default('active'),
  id: z.number().int().positive(),
  title: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const pageSchema = z.object({
  status: z.literal('success'),
  workspace: workspaceSchema.optional(),
  data: z.array(
    fields.extend({
      preview: z.string(),
      taskCount: z.number().default(0),
      completed: z.number().default(0),
    }),
  ),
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
    note: fields.extend({
      revision: z.number().int().positive(),
      tasks: tasks.default([]),
      content: z.string(),
      format: z.enum(['text', 'html']).default('text'),
    }),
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
  filters = '',
) {
  if (id !== undefined && (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4294967295)) {
    throw new NoteReadError(404);
  }
  const path = id === undefined ? '?page=' + page + filters : '/' + encodeURIComponent(id);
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
      status === 409
        ? 'This note changed in another tab. Copy your draft before reloading.'
        : status === 404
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
  id?: number | 'collections',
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

export type Organization = Pick<
  Note,
  'kind' | 'category' | 'color' | 'favorite' | 'pinned' | 'tasks'
>;
export async function addCollection(session: string, name: string) {
  await writeNote(session, 'POST', 'collections', { name });
}
export async function changeNote(
  session: string,
  id: number,
  patch: Partial<Pick<Note, 'pinned' | 'favorite' | 'state' | 'tasks' | 'kind'>> & {
    expectedRevision?: number | undefined;
  },
) {
  const response = await writeNote(session, 'PUT', id, patch);
  return detailSchema.parse(await response.json()).data.note;
}
export async function saveNote(
  sessionId: string,
  draft: Pick<Note, 'title' | 'content' | 'format'> & Partial<Organization>,
  id?: number,
  expectedRevision?: number,
) {
  const response = await writeNote(sessionId, id === undefined ? 'POST' : 'PUT', id, {
    ...draft,
    expectedRevision,
  });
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
    !sameContent ||
    (draft.kind !== undefined &&
      (draft.kind !== saved.kind ||
        draft.category !== saved.category ||
        draft.color !== saved.color ||
        draft.pinned !== saved.pinned ||
        draft.favorite !== saved.favorite ||
        JSON.stringify(draft.tasks) !== JSON.stringify(saved.tasks)))
  ) {
    throw new Error('Saved note does not match the draft');
  }
}

export async function deleteNote(sessionId: string, id: number, expectedRevision: number) {
  const response = await writeNote(sessionId, 'DELETE', id, { expectedRevision });
  if (response.status !== 204) throw new Error('Deletion not confirmed');
}
