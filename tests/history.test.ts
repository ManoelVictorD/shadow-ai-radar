import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  chromeTimeToIso,
  firefoxTimeToIso,
  HistoryScanError,
  scanHistoryBuffer,
} from '../src/scanners/history';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'radar-history-test-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function chromeTime(date: Date): number {
  return (date.getTime() + 11_644_473_600_000) * 1000;
}

function buildChromeHistory(rows: { url: string; visits: number; when: Date }[]): Buffer {
  const path = join(dir, 'History');
  const db = new Database(path);
  db.exec(
    'CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, last_visit_time INTEGER)',
  );
  const insert = db.prepare(
    'INSERT INTO urls (url, title, visit_count, last_visit_time) VALUES (?, ?, ?, ?)',
  );
  for (const row of rows) {
    insert.run(row.url, 'Título de teste', row.visits, chromeTime(row.when));
  }
  db.close();
  return readFileSync(path);
}

function buildFirefoxHistory(rows: { url: string; visits: number; when: Date }[]): Buffer {
  const path = join(dir, 'places.sqlite');
  const db = new Database(path);
  db.exec(
    'CREATE TABLE moz_places (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, last_visit_date INTEGER)',
  );
  const insert = db.prepare(
    'INSERT INTO moz_places (url, title, visit_count, last_visit_date) VALUES (?, ?, ?, ?)',
  );
  for (const row of rows) {
    insert.run(row.url, 'Título de teste', row.visits, row.when.getTime() * 1000);
  }
  db.close();
  return readFileSync(path);
}

describe('scanHistoryBuffer — Chrome/Edge', () => {
  it('encontra ferramentas de IA Aplicada no histórico e agrega por ferramenta', () => {
    const buffer = buildChromeHistory([
      { url: 'https://chatgpt.com/c/abc123', visits: 40, when: new Date('2026-12-06T10:00:00Z') },
      { url: 'https://chat.openai.com/c/def456', visits: 12, when: new Date('2026-12-05T09:00:00Z') },
      { url: 'https://claude.ai/chat/xyz', visits: 20, when: new Date('2026-12-06T11:00:00Z') },
      { url: 'https://www.google.com/search?q=receita', visits: 5, when: new Date('2026-12-06T12:00:00Z') },
      { url: 'https://github.com/manoel/repo', visits: 3, when: new Date('2026-12-06T12:00:00Z') },
    ]);
    const result = scanHistoryBuffer(buffer);
    expect(result.browser).toBe('chrome');
    expect(result.totalUrls).toBe(5);
    expect(result.matchedUrls).toBe(3);
    const chatgpt = result.matches.find((m) => m.toolId === 'chatgpt');
    expect(chatgpt?.visits).toBe(52);
    expect(chatgpt?.domainsSeen).toContain('chatgpt.com');
    expect(chatgpt?.domainsSeen).toContain('chat.openai.com');
    expect(chatgpt?.lastSeen).toBe('2026-12-06T10:00:00.000Z');
    const claude = result.matches.find((m) => m.toolId === 'claude');
    expect(claude?.visits).toBe(20);
    // google.com e github.com não são ferramentas de IA Aplicada do catálogo.
    expect(result.matches).toHaveLength(2);
  });

  it('não guarda URL completa nem título — só domínio e contagem', () => {
    const buffer = buildChromeHistory([
      {
        url: 'https://chatgpt.com/c/SEGREDO-DO-CONTRATO-123',
        visits: 1,
        when: new Date('2026-12-06T10:00:00Z'),
      },
    ]);
    const result = scanHistoryBuffer(buffer);
    expect(JSON.stringify(result)).not.toContain('SEGREDO-DO-CONTRATO-123');
    expect(JSON.stringify(result)).not.toContain('/c/');
    expect(result.matches[0].domainsSeen).toEqual(['chatgpt.com']);
  });

  it('ignora URL inválida sem quebrar', () => {
    const buffer = buildChromeHistory([
      { url: 'não-é-url', visits: 1, when: new Date('2026-12-06T10:00:00Z') },
      { url: 'https://perplexity.ai/search?q=x', visits: 4, when: new Date('2026-12-06T10:00:00Z') },
    ]);
    const result = scanHistoryBuffer(buffer);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].toolId).toBe('perplexity');
  });
});

describe('scanHistoryBuffer — Firefox', () => {
  it('lê places.sqlite e identifica o navegador', () => {
    const buffer = buildFirefoxHistory([
      { url: 'https://gemini.google.com/app', visits: 30, when: new Date('2026-12-06T10:00:00Z') },
      { url: 'https://pt.wikipedia.org/wiki/IA', visits: 2, when: new Date('2026-12-06T10:00:00Z') },
    ]);
    const result = scanHistoryBuffer(buffer);
    expect(result.browser).toBe('firefox');
    expect(result.totalUrls).toBe(2);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].toolId).toBe('gemini');
    expect(result.matches[0].lastSeen).toBe('2026-12-06T10:00:00.000Z');
  });
});

describe('scanHistoryBuffer — rejeições', () => {
  it('rejeita arquivo que não é SQLite', () => {
    expect(() => scanHistoryBuffer(Buffer.from('isto não é um banco de dados'))).toThrow(
      HistoryScanError,
    );
  });

  it('rejeita SQLite válido sem tabela de histórico', () => {
    const path = join(dir, 'outro.sqlite');
    const db = new Database(path);
    db.exec('CREATE TABLE qualquer (id INTEGER)');
    db.close();
    const buffer = readFileSync(path);
    expect(() => scanHistoryBuffer(buffer)).toThrow(/não é um histórico de navegador/);
  });

  it('rejeita arquivo maior que 10 MB', () => {
    const big = Buffer.alloc(10 * 1024 * 1024 + 1, 0);
    big.write('SQLite format 3\0', 0, 'latin1');
    expect(() => scanHistoryBuffer(big)).toThrow(/maior que 10 MB/);
  });
});

describe('conversão de timestamps', () => {
  it('Chrome: microssegundos desde 1601 viram ISO', () => {
    expect(chromeTimeToIso(chromeTime(new Date('2026-12-06T10:00:00.000Z')))).toBe(
      '2026-12-06T10:00:00.000Z',
    );
    expect(chromeTimeToIso(null)).toBeNull();
    expect(chromeTimeToIso(-5)).toBeNull();
    expect(chromeTimeToIso(0)).toBeNull();
  });

  it('Firefox: microssegundos desde 1970 viram ISO', () => {
    expect(firefoxTimeToIso(new Date('2026-12-06T10:00:00.000Z').getTime() * 1000)).toBe(
      '2026-12-06T10:00:00.000Z',
    );
    expect(firefoxTimeToIso(undefined)).toBeNull();
  });
});
