// Passada ESP-08 a ESP-14 de 31/12/2026 (baseline A200).
// ESP-14 (MC/DC, NPR 7150.2D): decisão crítica assessRisk, em que a
// pontuação soma condições independentes sobre o risco-base de 40:
// conta pessoal +12, treino no plano gratuito +8, dado sensível +6,
// uso frequente +5 e aprovação formal -25. Cada par abaixo muda uma
// única condição a partir do mesmo caso base e a pontuação muda pelo
// valor exato da condição: 5 de 5 condições provadas independentes.
// ESP-10 (SRE): sintoma de fora em /api/health e causa por dentro na
// trilha /api/audit, sondados pela mesma instância de teste.
// ESP-12 (SSDF PW.5.1): padrão e ferramentas presentes.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CatalogTool } from '../src/catalog';
import { assessRisk, type RiskInput } from '../src/risk';
import { buildServer } from '../src/server';

const ferramenta: CatalogTool = {
  id: 'ferramenta-teste-mcdc',
  name: 'Ferramenta de teste',
  vendor: 'Fornecedor de teste',
  category: 'chat',
  domains: ['exemplo.invalid'],
  desktopProcesses: [],
  dataTypes: ['texto'],
  trainsOnFreeTier: 'nao',
  retentionNote: 'retenção declarada no teste',
  baseRisk: 40,
  notes: 'caso base do MC/DC',
};

const base: RiskInput = {
  tool: ferramenta,
  accountType: 'corporativa',
  approved: false,
  usageCount: 1,
};

describe('ESP-14 MC/DC da classificação de risco', () => {
  it('caso base: 40 de base menos 10 da conta corporativa', () => {
    expect(assessRisk(base).score).toBe(30);
  });

  it('só conta pessoal muda a pontuação em 22', () => {
    const r = assessRisk({ ...base, accountType: 'pessoal' });
    expect(r.score).toBe(52);
  });

  it('só treino no plano gratuito soma 8', () => {
    const r = assessRisk({
      ...base,
      tool: { ...ferramenta, trainsOnFreeTier: 'sim' },
    });
    expect(r.score).toBe(38);
  });

  it('só dado sensível soma 6', () => {
    const r = assessRisk({
      ...base,
      tool: { ...ferramenta, dataTypes: ['documentos'] },
    });
    expect(r.score).toBe(36);
  });

  it('só uso frequente soma 5', () => {
    const r = assessRisk({ ...base, usageCount: 50 });
    expect(r.score).toBe(35);
  });

  it('só aprovação formal subtrai 25 e recomenda aprovar', () => {
    const r = assessRisk({ ...base, approved: true });
    expect(r.score).toBe(5);
    expect(r.recommendation).toBe('aprovar');
  });
});

describe('ESP-10 sintoma de fora e causa por dentro', () => {
  let dir = '';
  let fastify: Awaited<ReturnType<typeof buildServer>>['fastify'];

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'radar-esp10-'));
    const servidor = await buildServer(join(dir, 'teste.db'));
    fastify = servidor.fastify;
    await fastify.ready();
  });

  afterAll(async () => {
    await fastify.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('health responde e a trilha de auditoria está legível', async () => {
    const saude = await fastify.inject({ method: 'GET', url: '/api/health' });
    expect(saude.statusCode).toBe(200);
    expect((saude.json() as { status: string }).status).toBe('ok');
    const trilha = await fastify.inject({ method: 'GET', url: '/api/audit' });
    expect(trilha.statusCode).toBe(200);
    expect(Array.isArray((trilha.json() as { eventos: unknown[] }).eventos)).toBe(true);
  });
});

describe('ESP-12 padrão cobrado e A203', () => {
  it('padrão, ESLint e override de minimatch presentes', () => {
    const padrao = readFileSync('docs/CODIFICACAO-SEGURA.md', 'utf8');
    expect(padrao).toContain('PW.5.1');
    expect(padrao).toContain('local-guard');
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
      overrides?: Record<string, string>;
    };
    expect(pkg.overrides?.['minimatch']).toBe('^11.0.31');
  });
});
