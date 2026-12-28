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
export const createNoteSchema = z.strictObject({
  format: z.enum(['text', 'html']).optional(),
  title: z.string().trim().refine(textLength(1, 255), 'Use 1 to 255 characters'),
  content: z.string().refine(textLength(0, 1_000_000), 'Maximum 1,000,000 characters').optional(),
});
export const updateNoteSchema = createNoteSchema
  .partial()
  .refine(
    (value) => value.format === undefined || value.content !== undefined,
    'Supply content when changing format',
  )
  .refine(
    (value) => value.title !== undefined || value.content !== undefined,
    'Provide title or content',
  );
const positiveInteger = z
  .string()
  .regex(/^[1-9][0-9]{0,9}$/)
  .pipe(z.coerce.number<string>().int().positive().max(4294967295));
export const noteIdParamSchema = z.strictObject({ id: positiveInteger });
export const listNotesQuerySchema = z.strictObject({
  page: positiveInteger.default(1),
  limit: positiveInteger.pipe(z.number().max(50)).default(10),
});
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type PageQuery = z.infer<typeof listNotesQuerySchema>;
