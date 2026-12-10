// fuzz-history.ts — A46 (fast-check): o scanner de histórico
// (src/scanners/history.ts) recebe um ARQUIVO do usuário (cópia do
// History do Chrome/Edge ou do places.sqlite do Firefox) — entrada
// não confiável. Propriedades (do contrato em history.ts):
// - scanHistoryBuffer NUNCA lança nada além de HistoryScanError
//   (ARQUIVO_GRANDE, NAO_E_SQLITE, FORMATO_DESCONHECIDO ou
//   ARQUIVO_CORROMPIDO), qualquer que seja o buffer;
// - quando devolve resultado: matchedUrls <= totalUrls, matches
//   ordenados por visitas (decrescente), cada match com visits >= 1,
//   lastSeen null ou ISO válido, e domainsSeen não vazio.
// Roda SÓ no job `fuzz` (fuzz/vitest.fuzz.config.ts): o `npm test`
// padrão não pega este arquivo (sem sufixo .test).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  HistoryScanError,
  scanHistoryBuffer,
  type HistoryScanResult,
} from '../src/scanners/history';

const NUM_RUNS = Number(process.env.FUZZ_RUNS ?? 1000);
const SQLITE_MAGIC = 'SQLite format 3\0';

// Base real: um History do Chrome válido, construído aqui como no
// teste de unidade — as mutações sobre ele exercem o caminho SQLite.
function buildChromeHistory(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'radar-fuzz-seed-'));
  try {
    const path = join(dir, 'History');
    const db = new Database(path);
    db.exec(
      'CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, last_visit_time INTEGER)',
    );
    const insert = db.prepare(
      'INSERT INTO urls (url, title, visit_count, last_visit_time) VALUES (?, ?, ?, ?)',
    );
    const chromeTime = (date: Date): number =>
      (date.getTime() + 11_644_473_600_000) * 1000;
    insert.run('https://chatgpt.com/c/abc', 'ChatGPT', 12, chromeTime(new Date('2025-06-01T10:00:00Z')));
    insert.run('https://example.com/', 'Exemplo', 3, chromeTime(new Date('2025-06-01T09:00:00Z')));
    db.close();
    return readFileSync(path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const SEED = buildChromeHistory();

function checkResult(buffer: Buffer): void {
  // Invariante central: só o erro documentado escapa — arquivo
  // corrompido vira HistoryScanError, nunca exceção crua.
  let result: HistoryScanResult;
  try {
    result = scanHistoryBuffer(buffer);
  } catch (error) {
    expect(error).toBeInstanceOf(HistoryScanError);
    return;
  }
  expect(['chrome', 'firefox']).toContain(result.browser);
  expect(result.matchedUrls).toBeLessThanOrEqual(result.totalUrls);
  expect(result.totalUrls).toBeGreaterThanOrEqual(0);
  let anterior = Number.POSITIVE_INFINITY;
  for (const match of result.matches) {
    expect(match.visits).toBeGreaterThanOrEqual(1);
    expect(match.visits).toBeLessThanOrEqual(anterior);
    anterior = match.visits;
    expect(match.domainsSeen.length).toBeGreaterThan(0);
    for (const dominio of match.domainsSeen) {
      expect(typeof dominio).toBe('string');
    }
    if (match.lastSeen !== null) {
      expect(Number.isNaN(Date.parse(match.lastSeen))).toBe(false);
    }
  }
}

const bytesArbitrariosArb = fc
  .uint8Array({ minLength: 0, maxLength: 2048 })
  .map((arr) => Buffer.from(arr));

const sqliteMagicoArb = fc
  .uint8Array({ minLength: 0, maxLength: 2048 })
  .map((arr) => Buffer.concat([Buffer.from(SQLITE_MAGIC, 'latin1'), Buffer.from(arr)]));

const historicoMutadoArb = fc
  .array(
    fc.record({
      pos: fc.integer({ min: 0, max: SEED.length - 1 }),
      byte: fc.integer({ min: 0, max: 255 }),
    }),
    { minLength: 1, maxLength: 32 },
  )
  .map((mutacoes) => {
    const copia = Buffer.from(SEED);
    for (const { pos, byte } of mutacoes) copia[pos] = byte;
    return copia;
  });

describe('fuzz: scanHistoryBuffer', () => {
  it('nunca lança fora de HistoryScanError, para bytes arbitrários', () => {
    fc.assert(
      fc.property(bytesArbitrariosArb, (buffer) => {
        checkResult(buffer);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('nunca lança fora de HistoryScanError, para SQLite com magia válida', () => {
    fc.assert(
      fc.property(sqliteMagicoArb, (buffer) => {
        checkResult(buffer);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('nunca lança fora de HistoryScanError, para History válido mutado', () => {
    fc.assert(
      fc.property(historicoMutadoArb, (buffer) => {
        checkResult(buffer);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('lê o History válido e rejeita texto (sanidade)', () => {
    const ok = scanHistoryBuffer(SEED);
    expect(ok.browser).toBe('chrome');
    expect(ok.totalUrls).toBe(2);
    expect(() => scanHistoryBuffer(Buffer.from('não é sqlite'))).toThrow(
      HistoryScanError,
    );
  });
});
