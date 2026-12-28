import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const api = 'http://127.0.0.1:5027';
const baseURL = 'http://127.0.0.1:4187';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.mjs',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      command: 'node --import=tsx e2e/serve.mjs',
      env: { PORT: new URL(api).port, CLIENT_ORIGIN: baseURL },
      url: api + '/api/health',
      reuseExistingServer: false,
    },
    {
      cwd: root,
      command:
        'node node_modules/vite/bin/vite.js preview frontend --host 127.0.0.1 --port 4187 --strictPort',
      env: { API_PROXY_TARGET: api },
      url: baseURL,
      reuseExistingServer: false,
    },
  ],
});
