export interface HealthStatus {
  service: 'notes-api';
  status: 'ok';
  db: 'up';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  const response = await fetch('/api/health', { signal });
  if (!response.ok) throw new Error('Connection unavailable');
  const payload: unknown = await response.json();
  if (
    !isRecord(payload) ||
    payload.status !== 'success' ||
    !isRecord(payload.data) ||
    payload.data.service !== 'notes-api' ||
    payload.data.status !== 'ok' ||
    payload.data.db !== 'up'
  ) {
    throw new Error('Unexpected service response');
  }
  return { service: 'notes-api', status: 'ok', db: 'up' };
}
