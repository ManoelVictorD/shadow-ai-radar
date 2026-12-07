import { describe, expect, it } from 'vitest';
import {
  CATALOG,
  CATALOG_BY_ID,
  CATALOG_VERSION,
  findToolByHost,
  findToolsByProcessName,
  normalizeHost,
} from '../src/catalog';

describe('catálogo curado de ferramentas de IA', () => {
  it('tem versão e ao menos 20 ferramentas', () => {
    expect(CATALOG_VERSION).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
    expect(CATALOG.length).toBeGreaterThanOrEqual(20);
  });

  it('não tem id nem domínio duplicado', () => {
    const ids = CATALOG.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const domains = CATALOG.flatMap((t) => t.domains);
    expect(new Set(domains).size).toBe(domains.length);
  });

  it('toda ferramenta tem risco-base entre 0 e 100 e campos obrigatórios', () => {
    for (const tool of CATALOG) {
      expect(tool.baseRisk).toBeGreaterThanOrEqual(0);
      expect(tool.baseRisk).toBeLessThanOrEqual(100);
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.vendor.length).toBeGreaterThan(0);
      expect(tool.retentionNote.length).toBeGreaterThan(10);
      expect(tool.notes.length).toBeGreaterThan(10);
      expect(['sim', 'nao', 'desconhecido']).toContain(tool.trainsOnFreeTier);
      expect(tool.dataTypes.length).toBeGreaterThan(0);
    }
  });

  it('o índice por id bate com a lista', () => {
    for (const tool of CATALOG) {
      expect(CATALOG_BY_ID.get(tool.id)).toBe(tool);
    }
  });
});

describe('normalizeHost', () => {
  it('remove www, porta e caixa', () => {
    expect(normalizeHost('WWW.ChatGPT.COM:443')).toBe('chatgpt.com');
    expect(normalizeHost('  claude.ai ')).toBe('claude.ai');
  });
});

describe('findToolByHost', () => {
  it('casa o domínio exato', () => {
    expect(findToolByHost('chatgpt.com')?.id).toBe('chatgpt');
    expect(findToolByHost('chat.deepseek.com')?.id).toBe('deepseek');
  });

  it('casa subdomínio de domínio catalogado', () => {
    expect(findToolByHost('app.grammarly.com')?.id).toBe('grammarly');
    expect(findToolByHost('gemini.google.com')?.id).toBe('gemini');
  });

  it('não casa domínio parecido mas diferente — nem domínio amplo do produto', () => {
    expect(findToolByHost('chatgpt.com.evil.com')).toBeUndefined();
    expect(findToolByHost('notchatgpt.com')).toBeUndefined();
    expect(findToolByHost('google.com')).toBeUndefined();
    // github.com e office.com são o produto inteiro, não a IA: visitar o
    // GitHub ou o Office não prova uso de Copilot — por isso não estão no catálogo.
    expect(findToolByHost('github.com')).toBeUndefined();
    expect(findToolByHost('office.com')).toBeUndefined();
    expect(findToolByHost('openai.com')).toBeUndefined();
    expect(findToolByHost('platform.openai.com')?.id).toBe('chatgpt');
  });

  it('rejeita entrada vazia e localhost', () => {
    expect(findToolByHost('')).toBeUndefined();
    expect(findToolByHost('localhost')).toBeUndefined();
  });
});

describe('findToolsByProcessName', () => {
  it('casa o app desktop pelo nome do processo', () => {
    expect(findToolsByProcessName('ChatGPT').map((t) => t.id)).toContain('chatgpt');
    expect(findToolsByProcessName('cursor').map((t) => t.id)).toContain('cursor');
    expect(findToolsByProcessName('ollama serve').map((t) => t.id)).toContain('ollama');
  });

  it('não casa processo comum', () => {
    expect(findToolsByProcessName('firefox')).toEqual([]);
    expect(findToolsByProcessName('code')).toEqual([]);
  });
});
