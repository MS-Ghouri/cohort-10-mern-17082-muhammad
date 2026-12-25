export interface Account {
  user: { id: number; name: string; email: string; createdAt: string };
  expiresAt: string;
  noteCount: number;
}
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
  body?: Credentials | Record<string, never>,
  signal?: AbortSignal,
) {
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
  if (response.status === 401 && path !== 'auth/login') return null;
  const payload = await response.json();
  if (!response.ok) {
    const fields = Object.fromEntries(
      (payload.errors ?? []).map((e: { field: string; message: string }) => [e.field, e.message]),
    );
    throw new AccountError(
      response.status >= 500 ? 'Something went wrong. Please try again.' : payload.message,
      fields,
    );
  }
  return payload.data;
}

export async function currentAccount(signal?: AbortSignal): Promise<Account | null> {
  const account = await call('users/me', undefined, signal);
  if (account === null) return null;
  if (
    !account?.user?.name ||
    typeof account.noteCount !== 'number' ||
    !Number.isFinite(Date.parse(account.expiresAt))
  ) {
    throw new Error('Unexpected profile response');
  }
  return account;
}
export async function signIn(mode: 'login' | 'signup', input: Credentials): Promise<Account> {
  await call(mode === 'login' ? 'auth/login' : 'auth/register', input);
  const account = await currentAccount();
  if (!account) throw new AccountError('Please enable cookies and try again.');
  return account;
}
export async function signOut() {
  await call('auth/logout', {});
}
