// Catálogo curado de ferramentas de IA Aplicada conhecidas.
// Cada entrada descreve o que a ferramenta faz com os dados do usuário,
// com base nas políticas públicas de cada fornecedor (consultadas em
// dezembro/2026 — ver docs/architecture.md). A base é versionada junto com
// o código: nada é baixado de servidor externo em tempo de varredura.
// "desconhecido" significa: o fornecedor não declara o comportamento de
// forma clara — e a incerteza, aqui, aumenta o risco, não diminui.

export type ToolCategory =
  | 'chat'
  | 'codigo'
  | 'imagem'
  | 'audio'
  | 'reuniao'
  | 'produtividade'
  | 'escrita'
  | 'video'
  | 'dados';

export type TrainsOnFreeTier = 'sim' | 'nao' | 'desconhecido';

export interface CatalogTool {
  /** Identificador estável (nunca muda — usado nos relatórios). */
  id: string;
  name: string;
  vendor: string;
  category: ToolCategory;
  /** Domínios (host exato ou sufixo) que identificam o uso no histórico. */
  domains: string[];
  /** Substrings (minúsculas) do nome do processo desktop, quando houver app. */
  desktopProcesses: string[];
  /** Tipos de dado que o usuário costuma enviar para a ferramenta. */
  dataTypes: string[];
  /** O plano gratuito treina modelo com o que o usuário envia? */
  trainsOnFreeTier: TrainsOnFreeTier;
  /** O que se sabe sobre retenção/uso dos dados enviados. */
  retentionNote: string;
  /** Risco-base (0–100) antes dos ajustes de contexto (conta, aprovação). */
  baseRisk: number;
  notes: string;
}

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  chat: 'Chat de IA Aplicada',
  codigo: 'Código',
  imagem: 'Imagem',
  audio: 'Áudio',
  reuniao: 'Reunião',
  produtividade: 'Produtividade',
  escrita: 'Escrita',
  video: 'Vídeo',
  dados: 'Dados',
};

export const CATALOG_VERSION = '2026.12.07';

export { CATALOG } from './catalog-data.js';
import { CATALOG } from './catalog-data.js';

export const CATALOG_BY_ID = new Map(CATALOG.map((t) => [t.id, t]));

const DOMAIN_INDEX = new Map<string, CatalogTool>();
for (const tool of CATALOG) {
  for (const domain of tool.domains) {
    DOMAIN_INDEX.set(domain.toLowerCase(), tool);
  }
}

/** Normaliza um host para comparação: minúsculas, sem porta, sem `www.`. */
export function normalizeHost(host: string): string {
  let h = host.trim().toLowerCase();
  h = h.replace(/:\d+$/, '');
  if (h.startsWith('www.')) h = h.slice(4);
  return h;
}

/**
 * Encontra a ferramenta do catálogo para um host.
 * Casa o host exato ou qualquer subdomínio (ex.: `app.grammarly.com` → Grammarly).
 * Retorna `undefined` quando o host não é uma ferramenta de IA Aplicada conhecida.
 */
export function findToolByHost(host: string): CatalogTool | undefined {
  const normalized = normalizeHost(host);
  if (!normalized || normalized === 'localhost') return undefined;
  let current: string | undefined = normalized;
  while (current) {
    const tool = DOMAIN_INDEX.get(current);
    if (tool) return tool;
    const dot = current.indexOf('.');
    if (dot === -1) return undefined;
    current = current.slice(dot + 1);
  }
  return undefined;
}

/** Encontra ferramentas de IA Aplicada pelo nome do processo em execução. */
export function findToolsByProcessName(processName: string): CatalogTool[] {
  const name = processName.trim().toLowerCase();
  if (!name) return [];
  const found: CatalogTool[] = [];
  for (const tool of CATALOG) {
    for (const proc of tool.desktopProcesses) {
      if (name.includes(proc)) {
        found.push(tool);
        break;
      }
    }
  }
  return found;
}
