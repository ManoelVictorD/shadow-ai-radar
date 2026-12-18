import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/server';

let fastify: FastifyInstance;
let dir = '';
let historyCounter = 0;

function chromeTime(date: Date): number {
  return (date.getTime() + 11_644_473_600_000) * 1000;
}

function buildChromeHistoryBuffer(): Buffer {
  historyCounter += 1;
  const path = join(dir, `History-${historyCounter}`);
  const db = new Database(path);
  db.exec(
    'CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, last_visit_time INTEGER)',
  );
  const insert = db.prepare(
    'INSERT INTO urls (url, title, visit_count, last_visit_time) VALUES (?, ?, ?, ?)',
  );
  insert.run('https://chatgpt.com/c/abc', 'ChatGPT', 40, chromeTime(new Date('2026-12-06T10:00:00Z')));
  insert.run('https://claude.ai/chat/x', 'Claude', 20, chromeTime(new Date('2026-12-06T11:00:00Z')));
  insert.run('https://example.com/', 'Exemplo', 5, chromeTime(new Date('2026-12-06T12:00:00Z')));
  db.close();
  return readFileSync(path);
}

function multipartBody(
  boundary: string,
  fields: Record<string, string>,
  file: Buffer | null,
): Buffer {
  const chunks: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
  }
  if (file) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="history"; filename="History"\r\nContent-Type: application/octet-stream\r\n\r\n`,
      ),
    );
    chunks.push(file);
    chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  } else {
    chunks.push(Buffer.from(`--${boundary}--\r\n`));
  }
  return Buffer.concat(chunks);
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'radar-api-test-'));
  const { fastify: server } = await buildServer(join(dir, 'test.db'));
  fastify = server;
  await fastify.ready();
});

afterAll(async () => {
  await fastify.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('health e catálogo', () => {
  it('GET /api/health responde ok com a versão do catálogo', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { status: string; versaoCatalogo: string };
    expect(body.status).toBe('ok');
    expect(body.versaoCatalogo).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
  });

  it('GET /api/catalog lista as ferramentas curadas', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/catalog' });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { ferramentas: { id: string }[] };
    expect(body.ferramentas.some((t) => t.id === 'chatgpt')).toBe(true);
    expect(body.ferramentas.length).toBeGreaterThanOrEqual(20);
  });

  it('respostas da API carregam headers de segurança', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/health' });
    // ESP-04 18/12: CSP restritiva, script-src só 'self' sem unsafe-inline/eval.
    const csp = String(response.headers['content-security-policy'] ?? '');
    const scriptSrc = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src')) ?? '';
    expect(scriptSrc).toBe("script-src 'self'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
  });
});

describe('demonstração', () => {
  it('POST /api/demo/seed cria varredura fictícia com 12 ferramentas', async () => {
    const response = await fastify.inject({ method: 'POST', url: '/api/demo/seed' });
    expect(response.statusCode).toBe(201);
    const body = response.json() as {
      scan: { kind: string; consent_at: string | null };
      summary: { total: number; critico: number };
      findings: { tool_id: string }[];
    };
    expect(body.scan.kind).toBe('demo');
    expect(body.scan.consent_at).toBeNull();
    expect(body.summary.total).toBe(12);
    expect(body.summary.critico).toBeGreaterThanOrEqual(1);
    expect(body.findings.some((f) => f.tool_id === 'deepseek')).toBe(true);
  });

  it('GET /api/audit registra a demonstração', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/audit' });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { eventos: { action: string }[] };
    expect(body.eventos.some((e) => e.action === 'demonstracao_criada')).toBe(true);
  });
});

describe('varredura de processos', () => {
  it('sem consentimento, a varredura é recusada (400)', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/processes',
      payload: { consent: false, accountType: 'pessoal', approvedTools: [] },
    });
    expect(response.statusCode).toBe(400);
    const body = response.json() as { error: { code: string } };
    expect(body.error.code).toBe('CONSENTIMENTO_AUSENTE');
  });

  it('com consentimento, a varredura roda e devolve resumo', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/processes',
      payload: { consent: true, accountType: 'desconhecido', approvedTools: [] },
    });
    expect(response.statusCode).toBe(201);
    const body = response.json() as { scan: { kind: string }; summary: { total: number } };
    expect(body.scan.kind).toBe('processes');
    expect(typeof body.summary.total).toBe('number');
  });
});

describe('varredura de histórico', () => {
  const boundary = '----radar-test-boundary';

  it('sem consentimento, a varredura é recusada (400)', async () => {
    const payload = multipartBody(
      boundary,
      { consent: 'false', accountType: 'pessoal' },
      buildChromeHistoryBuffer(),
    );
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/history',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(response.statusCode).toBe(400);
    const body = response.json() as { error: { code: string } };
    expect(body.error.code).toBe('CONSENTIMENTO_AUSENTE');
  });

  it('sem arquivo, a varredura é recusada (400)', async () => {
    const payload = multipartBody(boundary, { consent: 'true', accountType: 'pessoal' }, null);
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/history',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(response.statusCode).toBe(400);
  });

  it('com consentimento e arquivo, encontra ChatGPT e Claude', async () => {
    const payload = multipartBody(
      boundary,
      { consent: 'true', accountType: 'pessoal', approvedTools: '[]' },
      buildChromeHistoryBuffer(),
    );
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/history',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(response.statusCode).toBe(201);
    const body = response.json() as {
      scan: { kind: string; total_urls: number; matched_urls: number };
      findings: { tool_id: string; occurrences: number }[];
    };
    expect(body.scan.kind).toBe('history');
    expect(body.scan.total_urls).toBe(3);
    expect(body.scan.matched_urls).toBe(2);
    const chatgpt = body.findings.find((f) => f.tool_id === 'chatgpt');
    expect(chatgpt?.occurrences).toBe(40);
    // A resposta nunca contém URL completa.
    expect(response.body).not.toContain('chatgpt.com/c/abc');
  });

  it('arquivo que não é histórico é recusado com 422', async () => {
    const fake = Buffer.from('não é sqlite');
    const payload = multipartBody(boundary, { consent: 'true' }, fake);
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/history',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(response.statusCode).toBe(422);
  });
});

describe('leitura, decisão, relatório e exclusão', () => {
  let scanId = 0;
  let findingId = 0;

  it('cria uma varredura de demonstração para os testes', async () => {
    const response = await fastify.inject({ method: 'POST', url: '/api/demo/seed' });
    const body = response.json() as {
      scan: { id: number };
      findings: { id: number }[];
    };
    scanId = body.scan.id;
    findingId = body.findings[0].id;
    expect(scanId).toBeGreaterThan(0);
  });

  it('GET /api/scans/:id devolve a varredura com achados', async () => {
    const response = await fastify.inject({ method: 'GET', url: `/api/scans/${scanId}` });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { findings: unknown[] };
    expect(body.findings.length).toBeGreaterThan(0);
  });

  it('GET de varredura inexistente devolve 404 genérico, sem vazar detalhe', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/scans/999999' });
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain('stack');
    expect(response.body).not.toContain('/home/');
    expect(response.body).not.toContain('node_modules');
    const body = response.json() as { error: { message: string } };
    expect(body.error.message).toBe('Varredura não encontrada.');
  });

  it('PATCH /api/findings/:id registra a decisão', async () => {
    const response = await fastify.inject({
      method: 'PATCH',
      url: `/api/findings/${findingId}`,
      payload: { decision: 'bloquear' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { decision: string };
    expect(body.decision).toBe('bloquear');
  });

  it('PATCH com decisão inválida devolve 400', async () => {
    const response = await fastify.inject({
      method: 'PATCH',
      url: `/api/findings/${findingId}`,
      payload: { decision: 'explodir' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('relatório CSV e HTML são servidos com o tipo certo', async () => {
    const csv = await fastify.inject({
      method: 'GET',
      url: `/api/scans/${scanId}/report?format=csv`,
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body).toContain('ferramenta;categoria');

    const html = await fastify.inject({
      method: 'GET',
      url: `/api/scans/${scanId}/report?format=html`,
    });
    expect(html.statusCode).toBe(200);
    expect(html.headers['content-type']).toContain('text/html');
    expect(html.body).toContain('Limites honestos');
  });

  it('formato de relatório inválido devolve 400', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: `/api/scans/${scanId}/report?format=pdf`,
    });
    expect(response.statusCode).toBe(400);
  });

  it('DELETE apaga a varredura e as leituras passam a dar 404', async () => {
    const deleted = await fastify.inject({ method: 'DELETE', url: `/api/scans/${scanId}` });
    expect(deleted.statusCode).toBe(200);
    const after = await fastify.inject({ method: 'GET', url: `/api/scans/${scanId}` });
    expect(after.statusCode).toBe(404);
  });

  it('rota de API desconhecida devolve 404 em JSON', async () => {
    const response = await fastify.inject({ method: 'GET', url: '/api/nao-existe' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toHaveProperty('error');
  });

  it('entrada malformada (JSON inválido) não quebra o servidor', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/processes',
      headers: { 'content-type': 'application/json' },
      payload: '{json inválido',
    });
    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain('stack');
  });
});
