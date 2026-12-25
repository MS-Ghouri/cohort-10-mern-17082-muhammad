import { getHealth } from './health';

describe('health API client', () => {
  const originalFetch = globalThis.fetch;
  const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  beforeEach(() => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });
  function response(body: unknown, ok = true): Response {
    return { ok, json: async () => body } as Response;
  }
  it('uses the same-origin API path and forwards cancellation', async () => {
    mockFetch.mockResolvedValue(
      response({ status: 'success', data: { service: 'notes-api', status: 'ok', db: 'up' } }),
    );
    const signal = new AbortController().signal;
    await expect(getHealth(signal)).resolves.toEqual({
      service: 'notes-api',
      status: 'ok',
      db: 'up',
    });
    expect(mockFetch).toHaveBeenCalledWith('/api/health', { signal });
  });
  it('rejects unsuccessful HTTP responses', async () => {
    mockFetch.mockResolvedValue(response({}, false));
    await expect(getHealth()).rejects.toThrow('Connection unavailable');
  });
  it.each([
    null,
    {},
    { status: 'success', data: {} },
    { status: 'success', data: { service: 'notes-api', status: 'ok' } },
    { status: 'success', data: { service: 'other', status: 'ok' } },
  ])('rejects invalid response %j', async (body) => {
    mockFetch.mockResolvedValue(response(body));
    await expect(getHealth()).rejects.toThrow('Unexpected service response');
  });
  it('propagates network failures for the screen to handle', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    await expect(getHealth()).rejects.toThrow('offline');
  });
});
