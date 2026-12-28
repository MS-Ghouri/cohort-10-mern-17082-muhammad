import { z } from 'zod';

// Count Unicode code points so an emoji counts once, as in MySQL utf8mb4.
function textLength(min: number, max: number) {
  return (value: string) => {
    if (value.length > 2 * max) return false;
    if (value.length >= 2 * min && value.length <= max) return true;
    let length = 0;
    for (let i = 0; i < value.length; i++) {
      if ((value.codePointAt(i) ?? 0) > 0xffff) i++;
      if (++length > max) return false;
    }
    return length >= min;
  };
}
const email = z.string().trim().toLowerCase().max(255).pipe(z.email());
const password = z
  .string()
  .min(1)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Maximum 72 UTF-8 bytes');
export const loginSchema = z.strictObject({ email, password });
export const registerSchema = z.strictObject({
  name: z.string().trim().refine(textLength(2, 100), 'Use 2 to 100 characters'),
  email,
  password: password
    .refine(textLength(8, 72), 'Use at least 8 characters')
    .regex(/[A-Za-z]/, 'Include a letter')
    .regex(/[0-9]/, 'Include a digit'),
});
const category = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\p{Cc}]+$/u);
export const collectionSchema = z.strictObject({ name: category });
const kind = z.enum(['text', 'checklist', 'idea', 'journal', 'meeting']);
const taskSchema = z.strictObject({ text: z.string().trim().min(1).max(300), done: z.boolean() });
const noteFields = z.strictObject({
  category: category.optional(),
  color: z.enum(['ivory', 'sage', 'sand', 'clay']).optional(),
  kind: kind.optional(),
  tasks: z.array(taskSchema).max(100).optional(),
  pinned: z.boolean().optional(),
  favorite: z.boolean().optional(),
  format: z.enum(['text', 'html']).optional(),
  title: z.string().trim().refine(textLength(1, 255), 'Use 1 to 255 characters'),
  content: z.string().refine(textLength(0, 1_000_000), 'Maximum 1,000,000 characters').optional(),
});
function validTasks(input: { kind?: string | undefined; tasks?: unknown[] | undefined }) {
  return !input.tasks?.length || input.kind === 'checklist';
}
export const createNoteSchema = noteFields.refine(validTasks, 'Tasks require a checklist');
const revision = z.number().int().positive().max(4294967295);
export const deleteNoteSchema = z.strictObject({ expectedRevision: revision });

export const updateNoteSchema = noteFields
  .partial()
  .extend({
    expectedRevision: revision.optional(),
    state: z.enum(['active', 'archive', 'trash']).optional(),
  })
  .refine(validTasks, 'Tasks require a checklist')
  .refine(
    (input) => input.kind === undefined || input.tasks !== undefined,
    'Supply tasks when changing type',
  )
  .refine(
    (value) => value.format === undefined || value.content !== undefined,
    'Supply content when changing format',
  )
  .refine(
    (value) => Object.keys(value).some((key) => key !== 'expectedRevision'),
    'Provide changes',
  );
const positiveInteger = z
  .string()
  .regex(/^[1-9][0-9]{0,9}$/)
  .pipe(z.coerce.number<string>().int().positive().max(4294967295));
export const noteIdParamSchema = z.strictObject({ id: positiveInteger });
export const listNotesQuerySchema = z.strictObject({
  section: z.enum(['all', 'favorites', 'archive', 'trash']).optional(),
  category: category.optional(),
  kind: kind.optional(),
  sort: z.enum(['updated', 'title']).optional(),
  q: z.string().trim().max(120).optional(),
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
});
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type PageQuery = z.infer<typeof listNotesQuerySchema>;
