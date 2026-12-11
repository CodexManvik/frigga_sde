import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api goes to the Express server, so the browser sees one origin and the
// server needs no CORS setup. `vite preview` reuses this proxy.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
