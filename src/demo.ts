// Dados de demonstração — uma empresa fictícia, para testar o radar sem
// varrer a máquina real.
//
// NENHUM dado real é usado aqui: os nomes, as contagens e as datas são
// inventados e determinísticos. A demonstração existe para que qualquer
// pessoa abra o painel e veja o radar funcionando em segundos — e para que
// os testes de ponta a ponta não dependam do histórico de ninguém.

import { CATALOG_BY_ID } from './catalog.js';
import type { AccountType } from './risk.js';

export interface DemoFindingSeed {
  toolId: string;
  occurrences: number;
  /** Dias atrás da última ocorrência (0 = hoje). */
  daysAgo: number;
  accountType: AccountType;
  approved: boolean;
  source: 'history' | 'processes';
}

export const DEMO_COMPANY = 'Empresa Exemplo LTDA (dados fictícios)';
export const DEMO_SEEDS: DemoFindingSeed[] = [
  { toolId: 'chatgpt', occurrences: 142, daysAgo: 0, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'claude', occurrences: 87, daysAgo: 0, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'gemini', occurrences: 54, daysAgo: 1, accountType: 'corporativa', approved: true, source: 'history' },
  { toolId: 'github-copilot', occurrences: 66, daysAgo: 0, accountType: 'corporativa', approved: true, source: 'processes' },
  { toolId: 'grammarly', occurrences: 40, daysAgo: 2, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'midjourney', occurrences: 31, daysAgo: 3, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'perplexity', occurrences: 23, daysAgo: 1, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'notion-ai', occurrences: 18, daysAgo: 4, accountType: 'corporativa', approved: true, source: 'history' },
  { toolId: 'otter', occurrences: 12, daysAgo: 1, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'deepseek', occurrences: 9, daysAgo: 5, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'chatpdf', occurrences: 7, daysAgo: 6, accountType: 'pessoal', approved: false, source: 'history' },
  { toolId: 'ollama', occurrences: 21, daysAgo: 0, accountType: 'corporativa', approved: true, source: 'processes' },
];

export function demoLastSeen(daysAgo: number): string {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return date.toISOString();
}

/** Valida as sementes em tempo de execução (protege contra erro de digitação no catálogo). */
export function validateDemoSeeds(): string[] {
  const problems: string[] = [];
  for (const seed of DEMO_SEEDS) {
    if (!CATALOG_BY_ID.has(seed.toolId)) {
      problems.push(`Semente de demonstração com toolId desconhecido: ${seed.toolId}`);
    }
    if (seed.occurrences <= 0) {
      problems.push(`Semente ${seed.toolId} com ocorrências inválidas: ${seed.occurrences}`);
    }
  }
  return problems;
}
