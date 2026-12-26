import { z } from 'zod';

const session = z.object({
  user: z.object({
    id: z.number().int().positive(),
    name: z.string().min(1),
    email: z.email(),
    createdAt: z.iso.datetime(),
  }),
  sessionId: z.uuid(),
  expiresAt: z.iso.datetime(),
});
const profile = session.extend({ noteCount: z.number().int().nonnegative() });
const failure = z.object({
  message: z.string(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
});

export type Account = z.infer<typeof profile>;
export type SignedIn = z.infer<typeof session>;
export interface Credentials {
  name?: string;
  email: string;
  password: string;
}
export class AccountError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function call(
  path: string,
  body?: Credentials | { sessionId: string },
  signal?: AbortSignal,
): Promise<unknown> {
  try {
    const response = await fetch('/api/' + path, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
      ...(body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Notesify': 'web' },
            body: JSON.stringify(body),
          }
        : {}),
    });
    if (response.status === 401 && (path === 'users/me' || path === 'auth/logout')) return null;
    const payload: unknown = await response.json();
    if (!response.ok) {
      const error = failure.safeParse(payload);
      if (!error.success || response.status >= 500)
        throw new AccountError('Something went wrong. Please try again.');
      const fields = Object.fromEntries((error.data.errors ?? []).map((e) => [e.field, e.message]));
      throw new AccountError(error.data.message, fields);
    }
    return z.object({ status: z.literal('success'), data: z.unknown() }).parse(payload).data;
  } catch (error) {
    if (signal?.aborted || error instanceof AccountError) throw error;
    throw new AccountError('Could not reach Notesify. Check your connection and try again.');
  }
}

// Serialize writes to the shared cookie across tabs in supported browsers.
async function changeSession<T>(operation: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return operation();
  try {
    return await navigator.locks.request('notesify-session', operation);
  } catch (error) {
    if (error instanceof AccountError) throw error;
    throw new AccountError('Could not update the browser session. Please try again.');
  }
}

export function currentAccount(signal?: AbortSignal): Promise<Account | null> {
  return call('users/me', undefined, signal).then((data) => profile.nullable().parse(data));
}
export function signIn(mode: 'login' | 'signup', input: Credentials): Promise<SignedIn> {
  return changeSession(() =>
    call(mode === 'login' ? 'auth/login' : 'auth/register', input).then((data) =>
      session.parse(data),
    ),
  );
}
export function signOut(sessionId: string): Promise<void> {
  return changeSession(() =>
    call('auth/logout', { sessionId }).then((data) => {
      z.null().parse(data);
    }),
  );
}
