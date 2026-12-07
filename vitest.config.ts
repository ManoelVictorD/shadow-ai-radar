import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    // O painel React não entra nos testes de unidade do Vitest aqui;
    // a lógica compartilhada (catálogo, risco) é testada no back-end.
  },
});
