import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Painel React: build autocontido em dist/panel, servido pelo Fastify.
// Sem dependência externa em tempo de execução (sem CDN, sem fonte externa)
// — o painel funciona offline e a CSP pode ser restritiva.
export default defineConfig({
  root: 'panel-src',
  plugins: [react()],
  build: {
    outDir: '../dist/panel',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 600,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
