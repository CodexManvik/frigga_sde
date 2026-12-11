import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api goes to the Express server, so the browser sees one origin and the
// server needs no CORS setup. `vite preview` reuses this proxy.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // API_URL lets Docker point the proxy at the api container. If the API
      // requires a write key, the proxy adds it here, on the server side, so
      // the key is never compiled into the browser bundle.
      '/api': {
        target: process.env.API_URL || 'http://localhost:3000',
        // Forward the browser's address so the API rate-limits per user.
        xfwd: true,
        headers: process.env.API_KEY ? { 'x-api-key': process.env.API_KEY } : {},
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
  },
});
