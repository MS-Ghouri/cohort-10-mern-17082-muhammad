import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { getHealth } from './api/health';

jest.mock('./api/health', () => ({ getHealth: jest.fn() }));
const health = jest.mocked(getHealth);
const originalFetch = globalThis.fetch;
const fetchApi = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const profile = {
  user: { id: 7, name: 'River Lee', email: 'river@example.org', createdAt: '2026-11-21T12:00:00Z' },
  noteCount: 4,
  sessionId: 'a3224b3e-45f2-4343-a4d3-47e580fad9ea',
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
};
function response(status: number, data: unknown = null, message = '') {
  return {
    ok: status < 400,
    status,
    json: async () => ({ status: status < 400 ? 'success' : 'error', data, message }),
  } as Response;
}
function noteList(total: number) {
  const data = Array.from({ length: total }, (_, i) => ({
    id: i + 1,
    title: 'Journal ' + (i + 1),
    preview: 'First line',
    createdAt: profile.user.createdAt,
    updatedAt: profile.user.createdAt,
  }));
  return {
    ...response(200),
    json: async () => ({
      status: 'success',
      data,
      meta: { page: 1, limit: 10, total, totalPages: Math.ceil(total / 10) },
    }),
  } as Response;
}
function open(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function submit() {
  fireEvent.click(screen.getByRole('button', { name: /^(log in|create account)$/i }));
}

beforeEach(() => {
  globalThis.fetch = fetchApi;
  fetchApi.mockReset().mockResolvedValue(response(401));
  health.mockReset().mockResolvedValue({ service: 'notes-api', status: 'ok', db: 'up' });
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

it('keeps the workspace private until session restoration completes', async () => {
  open('/profile');
  expect(screen.getByRole('status')).toHaveTextContent('Opening your space');
  expect(await screen.findByText('Welcome back')).toBeInTheDocument();
  expect(screen.queryByText(profile.user.name)).not.toBeInTheDocument();
});
it('recovers from a failed connection and cancels checks on unmount', async () => {
  health.mockRejectedValueOnce(new Error('offline'));
  const view = open();
  fireEvent.click(await screen.findByText('Try again'));
  await screen.findByText('Welcome back');
  expect(health).toHaveBeenCalledTimes(2);
  view.unmount();
  expect(health.mock.calls[1]?.[0]?.aborted).toBe(true);
});
it('validates signup fields and toggles password visibility', async () => {
  open();
  fireEvent.click(await screen.findByText('Create an account'));
  submit();
  expect(screen.getByLabelText('Full name')).toHaveFocus();
  expect(screen.getAllByRole('alert')).toHaveLength(3);
  type('Password', 'abc');
  submit();
  expect(screen.getByText(/Use 8 or more/)).toBeVisible();
  type('Password', 'à'.repeat(40) + '1x');
  submit();
  expect(screen.getByText(/72 bytes/)).toBeVisible();
  fireEvent.click(screen.getByLabelText('Show password'));
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  expect(fetchApi).toHaveBeenCalledTimes(1);
});
it('creates an account, restores the profile and logs out', async () => {
  open('/signup');
  await screen.findByLabelText('Full name');
  type('Full name', ' River Lee ');
  type('Email address', profile.user.email);
  type('Password', 'Letters123');
  fetchApi
    .mockResolvedValueOnce(response(201, profile))
    .mockResolvedValueOnce(response(200, profile))
    .mockResolvedValueOnce(noteList(4));
  submit();
  await screen.findByText('4 saved notes');
  expect(fetchApi).toHaveBeenCalledWith(
    '/api/auth/register',
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      headers: expect.objectContaining({ 'X-Notesify': 'web' }),
      body: JSON.stringify({
        email: profile.user.email,
        password: 'Letters123',
        name: 'River Lee',
      }),
    }),
  );
  fireEvent.click(screen.getByRole('link', { name: 'My profile' }));
  expect(screen.getByText(profile.user.email)).toBeVisible();
  fetchApi.mockResolvedValueOnce(response(200));
  fireEvent.click(screen.getByText('Log out'));
  await screen.findByText('Welcome back');
  expect(screen.queryByText(profile.user.email)).not.toBeInTheDocument();
  expect(fetchApi).toHaveBeenLastCalledWith(
    '/api/auth/logout',
    expect.objectContaining({ body: JSON.stringify({ sessionId: profile.sessionId }) }),
  );
});
it('shows a failed login, then allows a retry', async () => {
  open();
  await screen.findByText('Welcome back');
  type('Email address', profile.user.email);
  type('Password', 'pass');
  fetchApi.mockResolvedValueOnce(response(401, null, 'Invalid email or password'));
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  fetchApi
    .mockResolvedValueOnce(response(200, profile))
    .mockResolvedValueOnce(response(200, { ...profile, noteCount: 0 }))
    .mockResolvedValueOnce(noteList(0));
  submit();
  await screen.findByText('No notes yet');
  fetchApi.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByText('Log out'));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn’t log out/);
  expect(screen.queryByText('No notes yet')).toBeNull();
});
it('preserves a sibling draft when logout fails and the session is still active', async () => {
  const original = globalThis.BroadcastChannel;
  const channel = { close: jest.fn(), postMessage: jest.fn() };
  globalThis.BroadcastChannel = jest.fn().mockImplementation(() => channel);
  try {
    fetchApi
      .mockResolvedValueOnce(response(200, profile))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(response(200, profile));
    open('/profile');
    fireEvent.click(await screen.findByText('Log out'));
    await screen.findByText(/Couldn’t log out/);
    expect(fetchApi).toHaveBeenCalledTimes(3);
    expect(channel.postMessage).not.toHaveBeenCalled();
  } catch (cause) {
    throw new Error('Failed to verify sibling session protection after logout', { cause });
  } finally {
    globalThis.BroadcastChannel = original;
  }
});
it('clears an expired session', async () => {
  fetchApi.mockResolvedValueOnce(
    response(200, { ...profile, expiresAt: new Date(Date.now() - 1000).toISOString() }),
  );
  open('/profile');
  await waitFor(() => expect(screen.getByText(/Your session ended/)).toBeVisible());
  expect(fetchApi).toHaveBeenCalledTimes(1);
});
it('clears visible private data when another tab signs out of this session', async () => {
  const original = globalThis.BroadcastChannel;
  const channel = { close: jest.fn(), onmessage: (_event: MessageEvent) => {} };
  globalThis.BroadcastChannel = jest.fn().mockImplementation(() => channel);
  try {
    fetchApi.mockResolvedValueOnce(response(200, profile));
    open('/profile');
    await screen.findByText(profile.user.email);
    act(() => channel.onmessage(new MessageEvent('message', { data: 'different session' })));
    expect(screen.getByText(profile.user.email)).toBeVisible();
    act(() => channel.onmessage(new MessageEvent('message', { data: profile.sessionId })));
    await screen.findByText(/Your session ended/);
    expect(screen.queryByText(profile.user.email)).toBeNull();
    expect(channel.close).not.toHaveBeenCalled();
  } finally {
    globalThis.BroadcastChannel = original;
  }
});
it.each([true, false])(
  'checks sign-out broadcasts during restoration (same session %s)',
  async (same) => {
    const original = globalThis.BroadcastChannel;
    const channel = { close: jest.fn(), onmessage: (_event: MessageEvent) => {} };
    globalThis.BroadcastChannel = jest.fn().mockImplementation(() => channel);
    try {
      let finish!: (r: Response) => void;
      fetchApi.mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
      );
      const view = open('/profile');
      await waitFor(() => expect(fetchApi).toHaveBeenCalled());
      act(() =>
        channel.onmessage(
          new MessageEvent('message', { data: same ? profile.sessionId : 'different' }),
        ),
      );
      await act(async () => finish(response(200, profile)));
      if (same) {
        await screen.findByText('Welcome back');
        expect(screen.queryByText(profile.user.email)).toBeNull();
      } else await screen.findByText(profile.user.email);
      view.unmount();
      expect(channel.close).toHaveBeenCalled();
    } finally {
      globalThis.BroadcastChannel = original;
    }
  },
);
it('protects a replacement session from an old write returning 401', async () => {
  fetchApi.mockResolvedValueOnce(response(200, profile)).mockResolvedValueOnce(noteList(1));
  open('/dashboard');
  const pin = await screen.findByLabelText('Pin');
  let finish!: (r: Response) => void;
  fetchApi.mockReturnValueOnce(
    new Promise<Response>((resolve) => {
      finish = resolve;
    }),
  );
  fireEvent.click(pin);
  fetchApi.mockResolvedValueOnce(response(200));
  fireEvent.click(screen.getByText('Log out'));
  await screen.findByText('Welcome back');
  const next = { ...profile, sessionId: 'b571ce4c-5f47-4b1f-bcc9-40be28b647d4' };
  fetchApi
    .mockResolvedValueOnce(response(200, next))
    .mockResolvedValueOnce(response(200, next))
    .mockResolvedValueOnce(noteList(2));
  type('Email address', profile.user.email);
  type('Password', 'Letters123');
  submit();
  await screen.findByText('2 saved notes');
  await act(async () => finish(response(401)));
  expect(screen.getByText('2 saved notes')).toBeVisible();
});
it('rechecks the session when the tab regains focus', async () => {
  fetchApi.mockResolvedValueOnce(response(200, profile));
  open('/profile');
  await screen.findByText(profile.user.email);
  fireEvent.focus(window);
  expect(await screen.findByText(/Your session ended/)).toBeVisible();
  expect(screen.queryByText(profile.user.email)).toBeNull();
});
it('retries only the profile after a successful signup and trims pasted email whitespace', async () => {
  open('/signup');
  await screen.findByLabelText('Full name');
  type('Full name', profile.user.name);
  type('Email address', '\u00a0' + profile.user.email);
  type('Password', 'Letters123');
  fetchApi
    .mockResolvedValueOnce(response(201, profile))
    .mockRejectedValueOnce(new Error('offline'));
  submit();
  const retry = await screen.findByText('Try again');
  fetchApi.mockResolvedValueOnce(response(200, profile)).mockResolvedValueOnce(noteList(4));
  fireEvent.click(retry);
  await screen.findByText('4 saved notes');
  expect(fetchApi.mock.calls.filter(([url]) => url === '/api/auth/register')).toHaveLength(1);
});
it('rejects an unexpected session after login', async () => {
  open();
  await screen.findByText('Welcome back');
  type('Email address', profile.user.email);
  type('Password', 'Letters123');
  fetchApi
    .mockResolvedValueOnce(response(200, profile))
    .mockResolvedValueOnce(
      response(200, { ...profile, sessionId: 'b571ce4c-5f47-4b1f-bcc9-40be28b647d4' }),
    );
  submit();
  fireEvent.click(await screen.findByText('Return to login'));
  await screen.findByText('Welcome back');
  expect(screen.queryByText('4 saved notes')).toBeNull();
});
it('matches a trailing slash and refreshes the same user on focus', async () => {
  fetchApi.mockResolvedValueOnce(response(200, profile));
  open('/profile/');
  await screen.findByText(profile.user.email);
  fetchApi.mockResolvedValueOnce(
    response(200, {
      ...profile,
      user: { ...profile.user, name: 'River Smith' },
      expiresAt: new Date(Date.now() + 7200000).toISOString(),
    }),
  );
  fireEvent.focus(window);
  expect(await screen.findByText('River Smith')).toBeVisible();
});
it('returns to login after signup when the profile cannot load', async () => {
  open('/signup');
  await screen.findByLabelText('Full name');
  type('Full name', profile.user.name);
  type('Email address', profile.user.email);
  type('Password', 'Letters123');
  fetchApi
    .mockResolvedValueOnce(response(201, profile))
    .mockRejectedValueOnce(new Error('offline'));
  submit();
  fireEvent.click(await screen.findByText('Return to login'));
  await screen.findByText('Welcome back');
  expect(screen.queryByLabelText('Full name')).toBeNull();
});
it('does not confirm logout when the browser no longer has the session', async () => {
  fetchApi.mockResolvedValueOnce(response(200, profile));
  open('/profile');
  fireEvent.click(await screen.findByText('Log out'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not confirm session revocation',
  );
});
it('ignores a delayed profile check after logout', async () => {
  fetchApi.mockResolvedValueOnce(response(200, profile));
  open('/profile');
  await screen.findByText(profile.user.email);
  let finish!: (res: Response) => void;
  const delayed = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  fetchApi.mockReturnValueOnce(delayed).mockResolvedValueOnce(response(200));
  fireEvent.focus(window);
  fireEvent.click(screen.getByText('Log out'));
  await screen.findByText('Welcome back');
  // Flush the JSON read, validation and React updates from the delayed request.
  await act(async () => {
    finish(response(200, profile));
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
  expect(screen.getByText('Welcome back')).toBeVisible();
  expect(screen.queryByText(profile.user.email)).toBeNull();
  expect(fetchApi).toHaveBeenCalledTimes(3);
});
it('offers a way home for an unknown page', async () => {
  open('/missing');
  expect(await screen.findByText(/Page not found/)).toBeVisible();
});
