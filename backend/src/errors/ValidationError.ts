import type { ZodError } from 'zod';
import { AppError } from './AppError.js';

export class ValidationError extends AppError {
  readonly errors: { field: string; message: string }[] = [];
  constructor(error: ZodError, source: string) {
    super(400, 'Invalid request');
    const fields = new Set<string>();
    for (const issue of error.issues) {
      const field = issue.path.join('.') || source;
      if (fields.has(field)) continue;
      fields.add(field);
      const message = issue.code === 'unrecognized_keys' ? 'Unexpected field' : issue.message;
      this.errors.push({ field, message });
    }
  }
}
