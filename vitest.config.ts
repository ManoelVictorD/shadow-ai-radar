import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reportOnFailure: true,
      reporter: ['text-summary'],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', '**/*.test.*', '**/__tests__/**'],
      // Elevação onda 7 (16/12/2026): thresholds ratchet no piso medido
      // (statements/branches/functions/lines); meta >=90/85/90/90.
      thresholds: { statements: 90, branches: 80, functions: 93, lines: 92 },
    },
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    // O painel React não entra nos testes de unidade do Vitest aqui;
    // a lógica compartilhada (catálogo, risco) é testada no back-end.
  },
});
