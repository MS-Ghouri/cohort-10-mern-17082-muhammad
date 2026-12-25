import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { getHealth } from './api/health';

jest.mock('./api/health', () => ({ getHealth: jest.fn() }));
const health = jest.mocked(getHealth);

describe('workspace connection', () => {
  beforeEach(() => health.mockReset());
  it('shows loading then the actual healthy connection result', async () => {
    health.mockResolvedValue({ service: 'notes-api', status: 'ok', db: 'up' });
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Checking connection');
    expect(screen.getByRole('button')).toBeDisabled();
    expect(await screen.findByText('Connection ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /check again/i })).toBeEnabled();
  });
  it('shows failure and lets the user retry successfully', async () => {
    health
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ service: 'notes-api', status: 'ok', db: 'up' });
    render(<App />);
    expect(await screen.findByText(/we couldn’t connect/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Connection ready')).toBeInTheDocument();
    expect(health).toHaveBeenCalledTimes(2);
  });
  it('aborts an in-flight check when leaving the screen', () => {
    health.mockImplementation(() => new Promise(() => {}));
    const { unmount } = render(<App />);
    const signal = health.mock.calls[0]?.[0];
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});
