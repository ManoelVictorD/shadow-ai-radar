// Teste adversário da guarda anti-CSRF/DNS-rebinding (auditoria 13/12,
// item 4): site malicioso no mesmo navegador não pode ler, apagar nem
// disparar varredura na API local — nem por requisição cross-origin
// simples (CSRF), nem com domínio próprio resolvendo para 127.0.0.1
// (DNS-rebinding, Host do atacante). O painel local (loopback,
// same-origin) e ferramenta local sem Origin continuam funcionando.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isAllowedRequest } from '../src/local-guard';
import { buildServer } from '../src/server';

let fastify: FastifyInstance;
let dir = '';

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'radar-guard-test-'));
  const { fastify: server } = await buildServer(join(dir, 'test.db'));
  fastify = server;
  await fastify.ready();
});

afterAll(async () => {
  await fastify.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('guarda local — DNS-rebinding (Host do atacante)', () => {
  it('GET /api/scans com Host de domínio externo é 403', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/scans',
      headers: { host: 'atacante.example' },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('ORIGEM_NAO_PERMITIDA');
  });

  it('DELETE /api/scans/:id com Host externo é 403 (não apaga nada)', async () => {
    const seed = await fastify.inject({ method: 'POST', url: '/api/demo/seed' });
    const scanId = seed.json().scan.id as number;
    const response = await fastify.inject({
      method: 'DELETE',
      url: `/api/scans/${scanId}`,
      headers: { host: 'atacante.example:3000' },
    });
    expect(response.statusCode).toBe(403);
    const leitura = await fastify.inject({ method: 'GET', url: `/api/scans/${scanId}` });
    expect(leitura.statusCode).toBe(200);
  });

  it('Host parecido com loopback não passa (localhost.atacante.example)', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/scans',
      headers: { host: 'localhost.atacante.example' },
    });
    expect(response.statusCode).toBe(403);
  });
});

describe('guarda local — CSRF (Origin cross-origin)', () => {
  it('POST /api/demo/seed com Origin externo é 403', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/demo/seed',
      headers: { host: '127.0.0.1:3000', origin: 'https://atacante.example' },
    });
    expect(response.statusCode).toBe(403);
  });

  it('POST /api/scans/processes com Origin externo é 403 mesmo com consent', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/scans/processes',
      headers: {
        host: 'localhost:3000',
        origin: 'https://atacante.example',
        'content-type': 'application/json',
      },
      payload: { consent: true },
    });
    expect(response.statusCode).toBe(403);
  });

  it('Origin "null" e Origin malformado são 403', async () => {
    for (const origin of ['null', 'nao-e-url', 'file:///etc/passwd']) {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/scans',
        headers: { host: '127.0.0.1:3000', origin },
      });
      expect(response.statusCode).toBe(403);
    }
  });

  it('Sec-Fetch-Site cross-site é 403', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/api/demo/seed',
      headers: { host: '127.0.0.1:3000', 'sec-fetch-site': 'cross-site' },
    });
    expect(response.statusCode).toBe(403);
  });
});

describe('guarda local — uso legítimo continua', () => {
  it('painel local: Host/Origin loopback passa', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/api/scans',
      headers: { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' },
    });
    expect(response.statusCode).toBe(200);
  });

  it('localhost e [::1] passam; sem Origin (curl local) passa', async () => {
    for (const host of ['localhost:3000', '[::1]:3000', '127.0.0.2:3000']) {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/health',
        headers: { host },
      });
      expect(response.statusCode).toBe(200);
    }
  });
});

describe('isAllowedRequest — allowlist do operador', () => {
  it('host extra exato passa; subdomínio dele não', () => {
    const extra = ['radar.empresa.local'];
    expect(
      isAllowedRequest({ headers: { host: 'radar.empresa.local:3000' } }, extra),
    ).toBe(true);
    expect(
      isAllowedRequest({ headers: { host: 'x.radar.empresa.local:3000' } }, extra),
    ).toBe(false);
    expect(isAllowedRequest({ headers: { host: undefined } }, extra)).toBe(false);
  });
});
