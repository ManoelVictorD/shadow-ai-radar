import { describe, expect, it } from 'vitest';
import { CATALOG_BY_ID } from '../src/catalog';
import { assessRisk, summarizeRisks } from '../src/risk';

function tool(id: string) {
  const found = CATALOG_BY_ID.get(id);
  if (!found) throw new Error(`Ferramenta desconhecida no teste: ${id}`);
  return found;
}

describe('assessRisk — motor de classificação', () => {
  it('ferramenta local (Ollama) tem risco baixo e recomendação de aprovar', () => {
    const result = assessRisk({
      tool: tool('ollama'),
      accountType: 'corporativa',
      approved: true,
      usageCount: 21,
    });
    expect(result.level).toBe('baixo');
    expect(result.recommendation).toBe('aprovar');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('DeepSeek com conta pessoal é crítico e vai para bloquear', () => {
    const result = assessRisk({
      tool: tool('deepseek'),
      accountType: 'pessoal',
      approved: false,
      usageCount: 9,
    });
    expect(result.level).toBe('critico');
    expect(result.recommendation).toBe('bloquear');
    expect(result.score).toBeGreaterThanOrEqual(75);
  });

  it('conta corporativa reduz o risco em relação à pessoal', () => {
    const pessoal = assessRisk({
      tool: tool('chatgpt'),
      accountType: 'pessoal',
      approved: false,
      usageCount: 10,
    });
    const corporativa = assessRisk({
      tool: tool('chatgpt'),
      accountType: 'corporativa',
      approved: false,
      usageCount: 10,
    });
    expect(corporativa.score).toBeLessThan(pessoal.score);
  });

  it('ferramenta aprovada formalmente tem recomendação de aprovar', () => {
    const result = assessRisk({
      tool: tool('chatgpt'),
      accountType: 'pessoal',
      approved: true,
      usageCount: 100,
    });
    expect(result.recommendation).toBe('aprovar');
  });

  it('uso frequente aumenta o risco', () => {
    const pouco = assessRisk({
      tool: tool('perplexity'),
      accountType: 'desconhecido',
      approved: false,
      usageCount: 2,
    });
    const muito = assessRisk({
      tool: tool('perplexity'),
      accountType: 'desconhecido',
      approved: false,
      usageCount: 80,
    });
    expect(muito.score).toBeGreaterThan(pouco.score);
  });

  it('a pontuação nunca sai de 0–100', () => {
    const result = assessRisk({
      tool: tool('chatpdf'),
      accountType: 'pessoal',
      approved: false,
      usageCount: 10_000,
    });
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.score).toBeGreaterThanOrEqual(0);
    const low = assessRisk({
      tool: tool('ollama'),
      accountType: 'corporativa',
      approved: true,
      usageCount: 1,
    });
    expect(low.score).toBeGreaterThanOrEqual(0);
  });

  it('toda avaliação explica os motivos em texto claro', () => {
    const result = assessRisk({
      tool: tool('otter'),
      accountType: 'pessoal',
      approved: false,
      usageCount: 12,
    });
    expect(result.reasons.join(' ')).toContain('Conta pessoal');
    expect(result.reasons.length).toBeGreaterThanOrEqual(3);
  });
});

describe('summarizeRisks', () => {
  it('resume contagens e média sem quebrar com lista vazia', () => {
    const empty = summarizeRisks([]);
    expect(empty.total).toBe(0);
    expect(empty.averageScore).toBe(0);
    expect(empty.worstScore).toBe(0);

    const summary = summarizeRisks([
      assessRisk({ tool: tool('deepseek'), accountType: 'pessoal', approved: false, usageCount: 9 }),
      assessRisk({ tool: tool('ollama'), accountType: 'corporativa', approved: true, usageCount: 5 }),
    ]);
    expect(summary.total).toBe(2);
    expect(summary.critico).toBe(1);
    expect(summary.baixo).toBe(1);
    expect(summary.worstScore).toBeGreaterThanOrEqual(75);
  });
});
