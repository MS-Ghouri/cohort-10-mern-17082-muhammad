import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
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
const note = { revision: 3, id: 12, title: 'Afternoon walk', createdAt: date, updatedAt: date };
function response(data: unknown, status = 200, meta?: unknown) {
  return {
    ok: status >= 200 && status < 300,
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
  expect(await screen.findByText(note.title)).toBeVisible();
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
  expect(await screen.findByText('Page 1 of 2')).toBeVisible();
});

describe('Editing notes', () => {
  const full = { ...note, content: 'First draft' };
  function visit(path: string) {
    const router = createMemoryRouter([{ path: '*', element: <App /> }], {
      initialEntries: [path],
    });
    render(<RouterProvider router={router} />);
  }
  function change(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  async function writeParagraph(text: string) {
    const body = await screen.findByRole('textbox', { name: 'Note content' });
    await act(async () => {
      const block = document.createElement('p');
      block.textContent = text;
      body.replaceChildren(block);
      fireEvent.input(body);
    });
  }
  function click(name: string) {
    fireEvent.click(screen.getByRole('button', { name }));
  }
  afterEach(() => {
    jest.restoreAllMocks();
  });
  it('requires a title, trims it and keeps the dashboard layout after creating a note', async () => {
    const formatted = { ...full, content: '<p>First draft</p>', format: 'html' };
    fetchApi
      .mockResolvedValueOnce(response({ note: formatted }, 201))
      .mockResolvedValueOnce(page(1));
    visit('/notes/new?view=list');
    await screen.findByLabelText('Note title');
    click('Save note');
    expect(screen.getByRole('alert')).toHaveTextContent('Add a title');
    change('Note title', 'x'.repeat(256));
    click('Save note');
    expect(screen.getByRole('alert')).toHaveTextContent('256');
    expect(fetchApi).toHaveBeenCalledTimes(1);
    change('Note title', '  ' + note.title + ' ');
    await writeParagraph(full.content);
    click('Save note');
    await screen.findByRole('heading', { name: note.title, level: 3 });
    expect(screen.getByText('Note saved')).toHaveAttribute('role', 'status');
    expect(fetchApi).toHaveBeenNthCalledWith(
      2,
      '/api/notes',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: note.title, content: formatted.content, format: 'html' }),
        headers: expect.objectContaining({
          'X-Notesify': 'web',
          'X-Notesify-Session': profile.sessionId,
        }),
      }),
    );
    expect(screen.getByLabelText('List view')).toHaveAttribute('aria-current', 'true');
  });
  it('keeps an edit after a failed save or unexpected response, then allows retry', async () => {
    fetchApi
      .mockResolvedValueOnce(response({ note: full }))
      .mockResolvedValueOnce(response({}, 500))
      .mockResolvedValueOnce(response({ note: full }))
      .mockResolvedValueOnce(response({ note: { ...note, content: '', format: 'html' } }))
      .mockResolvedValueOnce(page(1));
    visit('/notes/12/edit');
    await screen.findByText(full.content);
    await writeParagraph('');
    click('Save note');
    await screen.findByText(/complete this change/);
    expect(screen.getByLabelText('Note content').textContent).toBe('');
    click('Save note');
    await screen.findByText(/draft is still here/);
    expect(screen.queryByText('Note saved')).toBeNull();
    click('Save note');
    await screen.findByText('My notes');
    expect(screen.getByText('Note saved')).toBeVisible();
    expect(fetchApi).toHaveBeenNthCalledWith(
      5,
      '/api/notes/12',
      expect.objectContaining({ method: 'PUT' }),
    );
  });

  it('shows a legacy HTML example as text and exposes the formatting controls', async () => {
    fetchApi.mockResolvedValueOnce(
      response({ note: { ...note, content: '<strong>Stay literal</strong>' } }),
    );
    visit('/notes/12/edit');
    const editor = await screen.findByRole('textbox', { name: 'Note content' });
    expect(editor).toHaveTextContent('<strong>Stay literal</strong>');
    expect(editor.querySelector('strong')).toBeNull();
    for (const name of [
      'Bold',
      'Italic',
      'Underline',
      'Heading 1',
      'Heading 2',
      'Heading 3',
      'Bullet list',
      'Numbered list',
      'Link',
      'Quote',
      'Inline code',
      'Code block',
      'Undo',
      'Redo',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
  it('keeps the content and text format on a title-only edit of an older note', async () => {
    const legacy = { ...note, content: '<strong>Literal</strong>\nLine two' };
    fetchApi
      .mockResolvedValueOnce(response({ note: legacy }))
      .mockResolvedValueOnce(response({ note: { ...legacy, title: 'Updated', format: 'text' } }))
      .mockResolvedValueOnce(page(1));
    visit('/notes/12/edit');
    await screen.findByRole('textbox', { name: 'Note content' });
    change('Note title', 'Updated');
    click('Save note');
    await screen.findByText('My notes');
    expect(fetchApi).toHaveBeenNthCalledWith(
      3,
      '/api/notes/12',
      expect.objectContaining({
        body: JSON.stringify({
          title: 'Updated',
          content: legacy.content,
          format: 'text',
          expectedRevision: 3,
        }),
      }),
    );
  });
  it('rejects unsafe links and inserts a corrected address with Enter', async () => {
    visit('/notes/new');
    const editor = await screen.findByRole('textbox', { name: 'Note content' });
    const address = screen.getByLabelText('Web or email address');
    const dialog = address.closest('dialog')!;
    // jsdom has no native modal behavior. Keep the shim on this dialog only.
    Object.assign(dialog, {
      showModal: () => dialog.setAttribute('open', ''),
      close: () => dialog.removeAttribute('open'),
    });
    click('Link');
    change('Web or email address', 'javascript:alert(1)');
    click('Apply');
    expect(address).toHaveAttribute('aria-invalid', 'true');
    expect(editor.querySelector('a')).toBeNull();

    change('Web or email address', ' https://example.org/notes ');
    fireEvent.keyDown(address, { key: 'Enter' });
    expect(dialog).not.toHaveAttribute('open');
    expect(editor.querySelector('a')).toHaveAttribute('href', 'https://example.org/notes');
    expect(editor).toHaveTextContent('https://example.org/notes');
  });
  it('accepts equivalent HTML when the server normalizes line breaks', async () => {
    const original = { ...note, format: 'html', content: '<p>Rain<br>Sun</p>' };
    fetchApi
      .mockResolvedValueOnce(response({ note: original }))
      .mockResolvedValueOnce(
        response({ note: { ...original, title: 'Weather', content: '<p>Rain<br />Sun</p>' } }),
      )
      .mockResolvedValueOnce(page(1));
    visit('/notes/12/edit');
    await screen.findByRole('textbox', { name: 'Note content' });
    change('Note title', 'Weather');
    click('Save note');
    expect(await screen.findByRole('heading', { name: 'My notes' })).toBeVisible();
  });
  it('warns before leaving, and discards only on confirmation', async () => {
    const confirm = jest
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    fetchApi.mockResolvedValueOnce(page(2));
    visit('/notes/new?page=2');
    await screen.findByLabelText('Note title');
    change('Note title', 'Draft');
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    expect(screen.getByDisplayValue('Draft')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));
    await screen.findByText('Page 2 of 2');
    expect(screen.queryByText('Note saved')).toBeNull();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(fetchApi).toHaveBeenCalledTimes(2);
  });
  it('exits on an expired write session', async () => {
    fetchApi.mockResolvedValueOnce(response({}, 401));
    visit('/notes/new');
    await screen.findByLabelText('Note title');
    change('Note title', 'Draft');
    click('Save note');
    await screen.findByText(/Your session ended/);
    expect(screen.queryByDisplayValue('Draft')).toBeNull();
  });
  it('requires confirmation and a 204 before showing the refreshed dashboard and count', async () => {
    fetchApi
      .mockResolvedValueOnce(response({ note: full }))
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({}, 409))
      .mockResolvedValueOnce(response({}, 204))
      .mockResolvedValueOnce(response([], 200, { page: 1, total: 0, limit: 10, totalPages: 0 }));
    visit('/notes/12?page=2');
    await screen.findByText(full.content);
    const dialog = screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };
    click('Delete');
    click('Cancel');
    expect(fetchApi).toHaveBeenCalledTimes(2);
    click('Delete');
    click('Delete note');
    await screen.findByText(/confirm deletion/);
    click('Delete note');
    await screen.findByText(/check the latest version before deleting/);
    click('Delete note');
    await screen.findByText('No notes yet');
    expect(fetchApi).toHaveBeenNthCalledWith(
      4,
      '/api/notes/12',
      expect.objectContaining({ method: 'DELETE', body: JSON.stringify({ expectedRevision: 3 }) }),
    );
    expect(fetchApi).toHaveBeenLastCalledWith('/api/notes?page=1', expect.anything());
    fireEvent.click(screen.getByLabelText('My profile'));
    await screen.findByText('0');
  });
});

it('renders allowed rich text while filtering unsafe tags and links', async () => {
  const content =
    '<h2>Heading</h2><p><strong>Bold</strong><img src="x" onerror="bad()"><a href="javascript:bad()">Unsafe</a><a href="https://example.org">Safe</a></p>';
  fetchApi.mockResolvedValueOnce(response({ note: { ...note, format: 'html', content } }));
  open('/notes/12');
  await screen.findByRole('heading', { name: 'Heading', level: 2 });
  expect(screen.getByText('Bold').tagName).toBe('STRONG');
  expect(document.querySelector('article img')).toBeNull();
  expect(screen.getByText('Unsafe')).not.toHaveAttribute('href');
  expect(screen.getByRole('link', { name: 'Safe' })).toHaveAttribute('href', 'https://example.org');
});
describe('Workspace organization', () => {
  const tasks = [{ text: 'Buy fruit', done: false }];
  const grocery = {
    ...note,
    kind: 'checklist',
    title: 'Farmers market',
    tasks,
    content: '',
    format: 'html',
    category: 'Work',
    favorite: true,
    color: 'sage',
    pinned: true,
  };
  const library = {
    collections: ['Personal', 'Work', 'Ideas', 'Market'],
    all: 3,
    archive: 1,
    favorites: 1,
    trash: 0,
  };
  function list(item: object = grocery) {
    const data = { ...grocery, ...item, completed: 0, taskCount: 1, preview: 'Buy fruit' };
    return {
      ...response({}),
      json: async () => ({
        status: 'success',
        data: [data],
        workspace: library,
        meta: { page: 1, total: 1, totalPages: 1, limit: 10 },
      }),
    } as Response;
  }
  function click(name: string | RegExp) {
    fireEvent.click(screen.getByRole('button', { name }));
  }
  function set(name: string, value: string) {
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  }
  it('creates a custom collection, navigates and searches the entire workspace', async () => {
    fetchApi
      .mockResolvedValueOnce(page(1))
      .mockResolvedValueOnce(response({}, 204))
      .mockResolvedValue(list());
    open();
    await screen.findByText(note.title);
    click('New collection');
    set('Collection name', 'Market');
    click('Save collection');
    await screen.findByRole('heading', { name: 'Market' });
    expect(fetchApi).toHaveBeenCalledWith(
      '/api/notes/collections',
      expect.objectContaining({ method: 'POST', body: '{"name":"Market"}' }),
    );
    expect(fetchApi).toHaveBeenLastCalledWith(
      '/api/notes?page=1&category=Market',
      expect.anything(),
    );
    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByRole('searchbox')).toHaveFocus();
    set('Search notes', 'fruit');
    fireEvent.submit(screen.getByRole('search'));
    await screen.findByText('Search results');
    expect(fetchApi).toHaveBeenLastCalledWith(
      '/api/notes?page=1&category=Market&q=fruit',
      expect.anything(),
    );
    click('Clear search');
    await screen.findByRole('heading', { name: 'Market' });
    set('Filter by type', 'checklist');
    await screen.findByText(grocery.title);
    set('Filter by collection', 'Work');
    await screen.findByText(grocery.title);
    set('Sort notes', 'title');
    await screen.findByText(grocery.title);
    expect(fetchApi).toHaveBeenLastCalledWith(
      '/api/notes?page=1&category=Work&kind=checklist&sort=title',
      expect.anything(),
    );
  });
  it('persists card actions and lets a failed restore be retried', async () => {
    fetchApi
      .mockResolvedValueOnce(list())
      .mockResolvedValueOnce(response({ note: grocery }))
      .mockResolvedValueOnce(list({ pinned: false }))
      .mockResolvedValueOnce(response({ note: grocery }))
      .mockResolvedValueOnce(list({ favorite: false, pinned: false }))
      .mockResolvedValueOnce(response({ note: grocery }))
      .mockResolvedValueOnce(page(1))
      .mockResolvedValueOnce(list({ state: 'trash' }))
      .mockResolvedValueOnce(response({}, 503))
      .mockResolvedValueOnce(response({ note: grocery }))
      .mockResolvedValueOnce(page(1));
    open();
    await screen.findByText('Pinned notes');
    click('Unpin');
    await screen.findByRole('button', { name: 'Pin' });
    click('Remove favorite');
    await screen.findByRole('button', { name: 'Favorite' });
    click('Move to Trash');
    await screen.findByText(note.title);
    click(/Trash 0/);
    await screen.findByText('Restore');
    click('Restore');
    expect(await screen.findByRole('alert')).toHaveTextContent('Retry');
    click('Restore');
    await screen.findByText(note.title);
    expect(fetchApi).toHaveBeenCalledWith(
      '/api/notes/12',
      expect.objectContaining({ method: 'PUT', body: '{"state":"active"}' }),
    );
  });
  it('sends the last read revision and warns about edits from another tab', async () => {
    fetchApi
      .mockResolvedValueOnce(response({ note: { ...grocery, revision: 7 } }))
      .mockResolvedValueOnce(response({}, 409));
    open('/notes/12');
    const box = await screen.findByLabelText('Buy fruit');
    fireEvent.click(box);
    expect(await screen.findByRole('alert')).toHaveTextContent('changed in another tab');
    expect(box).not.toBeChecked();
    expect(fetchApi).toHaveBeenCalledWith(
      '/api/notes/12',
      expect.objectContaining({ body: expect.stringContaining('"expectedRevision":7') }),
    );
  });
  it('clears a stale checklist warning after unpinning loads a newer revision', async () => {
    const latest = { ...grocery, revision: 9, pinned: false };
    fetchApi
      .mockResolvedValueOnce(response({ note: { ...grocery, revision: 7 } }))
      .mockResolvedValueOnce(response({}, 409))
      .mockResolvedValueOnce(response({ note: latest }))
      .mockResolvedValueOnce(response({ note: latest }));
    open('/notes/12');
    const box = await screen.findByLabelText('Buy fruit');
    fireEvent.click(box);
    await screen.findByRole('alert');
    click('Unpin');
    await screen.findByRole('button', { name: 'Pin' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Buy fruit')).toBe(box);
  });
  it('checks an item in the reader and keeps it checked when a later update fails', async () => {
    fetchApi
      .mockResolvedValueOnce(response({ note: grocery }))
      .mockResolvedValueOnce(
        response({ note: { ...grocery, tasks: [{ text: 'Buy fruit', done: true }] } }),
      )
      .mockRejectedValueOnce(new Error('offline'));
    open('/notes/12');
    const box = await screen.findByLabelText('Buy fruit');
    fireEvent.click(box);
    await screen.findByText('1 of 1 complete');
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.click(box);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t update');
    expect(box).toBeChecked();
  });
  it('edits checklist items, color, category and flags before saving', async () => {
    fetchApi.mockResolvedValueOnce(response({ note: grocery })).mockResolvedValueOnce(list());
    const router = createMemoryRouter([{ path: '*', element: <App /> }], {
      initialEntries: ['/notes/new'],
    });
    render(<RouterProvider router={router} />);
    await screen.findByLabelText('Note title');
    set('Note title', grocery.title);
    set('Note type', 'checklist');
    set('Collection', 'Work');
    click('sage');
    click('Pin note');
    click('Favorite');
    set('Item 1', 'Buy fruit');
    expect(screen.getByText('2 words')).toBeVisible();
    click('Add item');
    set('Item 2', 'Remove me');
    fireEvent.click(screen.getByLabelText('Complete item 2'));
    expect(screen.getByLabelText('Complete item 2')).toBeChecked();
    click('Remove item 2');
    click('Save note');
    await screen.findByText('Pinned notes');
    expect(fetchApi).toHaveBeenCalledWith(
      '/api/notes',
      expect.objectContaining({ body: expect.stringContaining('"kind":"checklist"') }),
    );
  });
});
