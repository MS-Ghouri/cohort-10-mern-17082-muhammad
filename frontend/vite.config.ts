import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_');
  const target = env.API_PROXY_TARGET ?? 'http://127.0.0.1:5000';
  const url = new URL(target);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid API_PROXY_TARGET');
  return {
    plugins: [react()],
    preview: { port: 4173, strictPort: true, proxy: { '/api': { target } } },
    server: { port: 5173, strictPort: true, proxy: { '/api': { target } } },
  };
});
