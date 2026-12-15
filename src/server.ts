// Servidor do Radar de Shadow AI — Fastify + SQLite local + painel React.
//
// O servidor escuta só em localhost por padrão (127.0.0.1): o radar é uma
// ferramenta local, não um serviço público. Bind fora de loopback é
// recusado no boot (sem autenticação na API; ver THREAT-MODEL.md).

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { assertLoopbackBind, config } from './config.js';
import { openDb } from './db.js';
import { ApiError, internalError } from './errors.js';
import { registerLocalGuard } from './local-guard.js';
import { registerApiRoutes } from './routes/api.js';

const here = dirname(fileURLToPath(import.meta.url));
const panelDir = join(here, 'panel');
const panelIndex = join(panelDir, 'index.html');

export async function buildServer(dbPath: string = config.dbPath) {
  const db = openDb(dbPath);
  const fastify = Fastify({
    logger: { level: 'info' },
    // Limite de payload JSON: 1 MB (baseline A20). O upload de histórico
    // tem limite próprio de 10 MB (multipart).
    bodyLimit: 1024 * 1024,
    connectionTimeout: 30_000,
  });

  // Headers de segurança (baseline A7). CSP restritiva: o painel é
  // autocontido — nenhum recurso externo (script, fonte, imagem).
  // frameguard DENY explícito (o padrão do helmet é SAMEORIGIN).
  fastify.register(helmet, {
    frameguard: { action: 'deny' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false, // sem recursos cross-origin no painel
  });

  // Rate limiting global (baseline B8): 100 requisições/minuto por IP.
  // As varreduras têm limite próprio e mais estrito (10/min).
  //
  // ATENÇÃO — o `await` aqui é obrigatório, não é estilo: o
  // @fastify/rate-limit instala o limite pelo hook `onRoute`, que só
  // alcança as rotas registradas DEPOIS dele. Como `fastify.register()` é
  // assíncrono, sem o `await` as rotas da API eram registradas antes do
  // plugin carregar — e nenhum limite era aplicado (o servidor respondia
  // 201 para qualquer rajada). Descoberto pelo teste adversário de
  // 2026-12-07 (ver docs/adversarial-test.md, vetor 24). Nunca remover
  // este `await` sem reexecutar o teste de rajada.
  await fastify.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  // Upload do arquivo de histórico (multipart, até 10 MB).
  fastify.register(multipart, {
    limits: { fileSize: config.maxHistoryBytes, files: 1, fields: 10 },
  });

  // Guarda anti-CSRF/DNS-rebinding em toda a API (auditoria 13/12,
  // item 4): Host/Origin só loopback (+ allowlist do operador).
  registerLocalGuard(fastify, config.allowedHosts);

  registerApiRoutes(fastify, db);

  // Painel web (build do Vite em dist/panel). Sem build, a raiz explica
  // como construir — o servidor nunca quebra por falta do painel.
  if (existsSync(panelDir)) {
    fastify.register(fastifyStatic, { root: panelDir, prefix: '/' });
  }

  // Erro genérico para o usuário + detalhe só no log (baseline A8).
  fastify.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      reply.code(error.statusCode).send({
        error: { code: error.code, message: error.userMessage, requestId: request.id },
      });
      return;
    }
    // Erros de validação do Fastify (ex.: body acima do limite, JSON inválido)
    const validation = (error as { validation?: unknown }).validation;
    if (validation) {
      reply.code(400).send({
        error: {
          code: 'ENTRADA_INVALIDA',
          message: 'A requisição não pôde ser processada. Verifique os dados enviados.',
          requestId: request.id,
        },
      });
      return;
    }
    // Erro de cliente do Fastify (ex.: JSON inválido — FST_ERR_CTP_INVALID_JSON_BODY):
    // 4xx, sem vazar detalhe.
    const statusCode = (error as { statusCode?: unknown }).statusCode;
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      reply.code(statusCode).send({
        error: {
          code: 'ENTRADA_INVALIDA',
          message: 'A requisição não pôde ser processada. Verifique os dados enviados.',
          requestId: request.id,
        },
      });
      return;
    }
    request.log.error({ err: error }, 'Erro não tratado');
    const generic = internalError();
    reply.code(generic.statusCode).send({
      error: { code: generic.code, message: generic.userMessage, requestId: request.id },
    });
  });

  fastify.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.code(404).send({
        error: { code: 'NAO_ENCONTRADO', message: 'Recurso não encontrado.', requestId: request.id },
      });
      return;
    }
    if (existsSync(panelIndex)) {
      reply.type('text/html; charset=utf-8').send(readFileSync(panelIndex, 'utf-8'));
      return;
    }
    reply
      .code(404)
      .type('text/plain; charset=utf-8')
      .send(
        'Painel não construído. Rode "npm run build" e reinicie o servidor. A API continua disponível em /api/health.',
      );
  });

  return { fastify, db };
}

async function main(): Promise<void> {
  assertLoopbackBind(config.host);
  const { fastify } = await buildServer();
  try {
    await fastify.listen({ host: config.host, port: config.port });
    fastify.log.info(
      `Radar de Shadow AI no ar em http://${config.host}:${config.port} (só local por padrão)`,
    );
  } catch (error) {
    fastify.log.error({ err: error }, 'Falha ao subir o servidor');
    process.exit(1);
  }
}

// Só sobe o servidor quando executado diretamente (os testes importam buildServer).
// Compara caminhos resolvidos: `node dist/server.js` passa argv[1] relativo.
import { resolve } from 'node:path';
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  void main();
}
