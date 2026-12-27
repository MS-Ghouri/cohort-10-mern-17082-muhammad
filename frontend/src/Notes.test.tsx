import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

jest.mock('./api/health', () => ({ getHealth: () => Promise.resolve() }));
const original = globalThis.fetch;
const fetchApi = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const date = '2026-11-20T12:30:00.000Z';
const profile = {
  user: { name: 'River', id: 42, email: 'river@example.org', createdAt: date },
  noteCount: 11,
  sessionId: 'c8e48f54-6d7c-4a1c-8d99-4176fb4d1857',
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
};
const note = { id: 12, title: 'Afternoon walk', createdAt: date, updatedAt: date };
function response(data: unknown, status = 200, meta?: unknown) {
  return {
    ok: status === 200,
    status,
    json: async () => ({ status: 'success', data, meta }),
  } as Response;
}
function page(n: number) {
  return response([{ ...note, preview: 'An afternoon outside' }], 200, {
    page: n,
    total: 11,
    limit: 10,
    totalPages: 2,
  });
}
function open(path = '/dashboard') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  globalThis.fetch = fetchApi;
  fetchApi.mockReset().mockResolvedValueOnce(response(profile));
});
afterEach(() => {
  globalThis.fetch = original;
});
it('loads a second page, switches layouts and returns to it after reading safely', async () => {
  const content = '<img src=x onerror="alert(1)"> summer';
  fetchApi
    .mockResolvedValueOnce(page(1))
    .mockResolvedValueOnce(page(2))
    .mockResolvedValueOnce(response({ note: { ...note, content } }))
    .mockResolvedValueOnce(page(2));
  open();
  fireEvent.click(await screen.findByText('Next'));
  await screen.findByText('Page 2 of 2');
  expect(fetchApi).toHaveBeenLastCalledWith(
    '/api/notes?page=2',
    expect.objectContaining({ headers: { 'X-Notesify-Session': profile.sessionId } }),
  );
  fireEvent.click(screen.getByLabelText('List view'));
  fireEvent.click(screen.getByText(note.title));
  await screen.findByText(content);
  expect(document.querySelector('article img')).toBeNull();
  fireEvent.click(screen.getByText('Back to notes'));
  await screen.findByText('Page 2 of 2');
  expect(screen.getByLabelText('List view')).toHaveAttribute('aria-current', 'true');
  expect(screen.getByText('Previous')).toHaveAttribute('href', '/dashboard?view=list');
});
it('shows loading while a page is pending and cancels on navigation', async () => {
  fetchApi.mockReturnValueOnce(new Promise<Response>(() => {}));
  open();
  await screen.findByText('Opening your notes…');
  const signal = fetchApi.mock.calls[1]?.[1]?.signal;
  fireEvent.click(screen.getByLabelText('My profile'));
  expect(signal?.aborted).toBe(true);
});
it('retries a failed request and validates the response', async () => {
  fetchApi
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(response({}))
    .mockResolvedValueOnce(page(1));
  open();
  fireEvent.click(await screen.findByText('Try again'));
  fireEvent.click(await screen.findByText('Try again'));
  await screen.findByText(note.title);
});
it('avoids calling a note empty when only the preview is blank', async () => {
  fetchApi.mockResolvedValueOnce(
    response([{ ...note, preview: '' }], 200, { page: 1, limit: 10, total: 1, totalPages: 1 }),
  );
  open();
  await screen.findByText('No preview available');
  expect(screen.queryByText('Empty note')).toBeNull();
});
it('does not expose an unavailable note', async () => {
  fetchApi.mockResolvedValueOnce(response(null, 404));
  open('/notes/91');
  await screen.findByText('Note not found');
  expect(screen.queryByText('Try again')).toBeNull();
});
it('keeps malformed note IDs out of requests', async () => {
  open('/notes/bad-id');
  await screen.findByText('Note not found');
  expect(fetchApi).toHaveBeenCalledTimes(1);
});
it('redirects an expired workspace to login', async () => {
  fetchApi.mockResolvedValueOnce(response(null, 401));
  open();
  await screen.findByText(/Your session ended/);
  expect(screen.queryByText('My notes')).toBeNull();
});
it('offers recovery when a page is past the last note', async () => {
  fetchApi
    .mockResolvedValueOnce(response([], 200, { page: 3, total: 11, limit: 10, totalPages: 2 }))
    .mockResolvedValueOnce(page(1));
  open('/dashboard?page=3');
  fireEvent.click(await screen.findByText('Go to first page'));
  await screen.findByText('Page 1 of 2');
});
