// Varredura de histórico de navegação LOCAL.
//
// Como funciona:
// 1. O usuário aponta (envia) uma CÓPIA do arquivo de histórico do navegador
//    — Chrome/Edge: arquivo `History` (SQLite); Firefox: `places.sqlite`.
//    O navegador precisa estar FECHADO (o arquivo fica travado enquanto ele
//    está aberto) — o painel explica isso antes do envio.
// 2. O arquivo é validado (cabeçalho SQLite) e aberto SOMENTE PARA LEITURA,
//    numa cópia temporária que é apagada ao final.
// 3. São lidos apenas: host, contagem de visitas e última visita.
//    NUNCA são lidos nem guardados: URL completa, título da página, termo
//    de busca ou qualquer conteúdo.
// 4. Cada host é cruzado com o catálogo curado de ferramentas de IA Aplicada.
//
// Limites honestos (ver README): a varredura só vê o que está no histórico
// local — não detecta app mobile, uso em outro computador, navegação anônima
// nem ferramenta acessada por outro caminho (ex.: via API ou app desktop
// sem processo identificável).

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { findToolByHost, normalizeHost } from '../catalog.js';

export interface HistoryMatch {
  toolId: string;
  toolName: string;
  category: string;
  /** Quantas visitas a domínios dessa ferramenta foram encontradas. */
  visits: number;
  /** Última visita registrada (ISO) ou null quando o histórico não informa. */
  lastSeen: string | null;
  /** Domínios distintos da ferramenta que apareceram (nunca URLs completas). */
  domainsSeen: string[];
}

export interface HistoryScanResult {
  browser: 'chrome' | 'firefox' | 'desconhecido';
  /** Total de URLs lidas no arquivo (antes do cruzamento com o catálogo). */
  totalUrls: number;
  /** Quantas URLs eram de ferramentas de IA Aplicada conhecidas. */
  matchedUrls: number;
  matches: HistoryMatch[];
}

const SQLITE_MAGIC = 'SQLite format 3\0';
const MAX_ROWS = 50_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export class HistoryScanError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'ARQUIVO_GRANDE'
      | 'NAO_E_SQLITE'
      | 'FORMATO_DESCONHECIDO'
      | 'ARQUIVO_CORROMPIDO',
  ) {
    super(message);
    this.name = 'HistoryScanError';
  }
}

function hasSqliteMagic(buffer: Buffer): boolean {
  return buffer.subarray(0, SQLITE_MAGIC.length).toString('latin1') === SQLITE_MAGIC;
}

/** Converte o timestamp do Chrome (microssegundos desde 1601-01-01) para ISO. */
export function chromeTimeToIso(microseconds: number | null | undefined): string | null {
  if (typeof microseconds !== 'number' || !Number.isFinite(microseconds) || microseconds <= 0) {
    return null;
  }
  const unixMs = Math.floor(microseconds / 1000) - 11_644_473_600_000;
  if (unixMs <= 0 || unixMs > Date.now() + 86_400_000) return null;
  return new Date(unixMs).toISOString();
}

/** Converte o timestamp do Firefox (microssegundos desde 1970-01-01) para ISO. */
export function firefoxTimeToIso(microseconds: number | null | undefined): string | null {
  if (typeof microseconds !== 'number' || !Number.isFinite(microseconds) || microseconds <= 0) {
    return null;
  }
  const unixMs = Math.floor(microseconds / 1000);
  if (unixMs <= 0 || unixMs > Date.now() + 86_400_000) return null;
  return new Date(unixMs).toISOString();
}

function tableExists(db: Database.Database, name: string): boolean {
  const row = db
    .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { ok: number } | undefined;
  return Boolean(row?.ok);
}

function scanChrome(db: Database.Database): HistoryScanResult {
  const rows = db
    .prepare(
      'SELECT url, visit_count, last_visit_time FROM urls ORDER BY visit_count DESC LIMIT ?',
    )
    .all(MAX_ROWS) as { url: unknown; visit_count: unknown; last_visit_time: unknown }[];
  return aggregate(rows, 'chrome', (row) => ({
    host: extractHost(row.url),
    lastSeen: chromeTimeToIso(typeof row.last_visit_time === 'number' ? row.last_visit_time : null),
    visits: typeof row.visit_count === 'number' && row.visit_count > 0 ? row.visit_count : 1,
  }));
}

function scanFirefox(db: Database.Database): HistoryScanResult {
  const rows = db
    .prepare(
      'SELECT url, visit_count, last_visit_date FROM moz_places ORDER BY visit_count DESC LIMIT ?',
    )
    .all(MAX_ROWS) as { url: unknown; visit_count: unknown; last_visit_date: unknown }[];
  return aggregate(rows, 'firefox', (row) => ({
    host: extractHost(row.url),
    lastSeen: firefoxTimeToIso(typeof row.last_visit_date === 'number' ? row.last_visit_date : null),
    visits: typeof row.visit_count === 'number' && row.visit_count > 0 ? row.visit_count : 1,
  }));
}

function extractHost(url: unknown): string | null {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function aggregate<T>(
  rows: T[],
  browser: 'chrome' | 'firefox',
  toVisit: (row: T) => { host: string | null; lastSeen: string | null; visits: number },
): HistoryScanResult {
  const byTool = new Map<string, HistoryMatch>();
  let matchedUrls = 0;
  for (const row of rows) {
    const visit = toVisit(row);
    if (!visit.host) continue;
    const tool = findToolByHost(visit.host);
    if (!tool) continue;
    matchedUrls += 1;
    const host = normalizeHost(visit.host);
    const existing = byTool.get(tool.id);
    if (existing) {
      existing.visits += visit.visits;
      if (!existing.domainsSeen.includes(host)) existing.domainsSeen.push(host);
      if (
        visit.lastSeen &&
        (!existing.lastSeen || visit.lastSeen > existing.lastSeen)
      ) {
        existing.lastSeen = visit.lastSeen;
      }
    } else {
      byTool.set(tool.id, {
        toolId: tool.id,
        toolName: tool.name,
        category: tool.category,
        visits: visit.visits,
        lastSeen: visit.lastSeen,
        domainsSeen: [host],
      });
    }
  }
  const matches = [...byTool.values()].sort((a, b) => b.visits - a.visits);
  return { browser, totalUrls: rows.length, matchedUrls, matches };
}

/**
 * Varre um arquivo de histórico (buffer em memória) e devolve os achados.
 * O buffer é copiado para um arquivo temporário (o SQLite precisa de arquivo),
 * aberto somente para leitura e apagado ao final — mesmo em caso de erro.
 */
export function scanHistoryBuffer(buffer: Buffer): HistoryScanResult {
  if (buffer.length > MAX_FILE_BYTES) {
    throw new HistoryScanError(
      'O arquivo de histórico é maior que 10 MB. Envie apenas o arquivo History/places.sqlite.',
      'ARQUIVO_GRANDE',
    );
  }
  if (buffer.length < SQLITE_MAGIC.length || !hasSqliteMagic(buffer)) {
    throw new HistoryScanError(
      'O arquivo enviado não é um banco SQLite válido. Envie o arquivo History (Chrome/Edge) ou places.sqlite (Firefox), com o navegador fechado.',
      'NAO_E_SQLITE',
    );
  }
  // Prefixo com o pid: processos paralelos (workers de teste, instancias
  // do servidor) nao se confundem ao listar o diretorio temporario.
  const dir = mkdtempSync(join(tmpdir(), `shadow-ai-radar-${process.pid}-`));
  const path = join(dir, 'history.sqlite');
  try {
    copyFileSyncToTemp(buffer, path);
    const db = new Database(path, { readonly: true, fileMustExist: true });
    try {
      if (tableExists(db, 'urls')) return scanChrome(db);
      if (tableExists(db, 'moz_places')) return scanFirefox(db);
      throw new HistoryScanError(
        'O arquivo é um SQLite válido, mas não é um histórico de navegador reconhecido (sem as tabelas urls nem moz_places).',
        'FORMATO_DESCONHECIDO',
      );
    } finally {
      db.close();
    }
  } catch (error) {
    if (error instanceof HistoryScanError) throw error;
    throw new HistoryScanError(
      'Não foi possível ler o arquivo de histórico. Ele pode estar corrompido ou travado pelo navegador aberto.',
      'ARQUIVO_CORROMPIDO',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function copyFileSyncToTemp(buffer: Buffer, path: string): void {
  // Escrita direta do buffer (sem passar por disco de origem do usuário).
  writeFileSync(path, buffer);
}
