import { z } from 'zod';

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
  data: z.object({ note: fields.extend({ content: z.string() }) }),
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
