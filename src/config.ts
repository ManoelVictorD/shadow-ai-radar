// Configuração por variáveis de ambiente — com padrões seguros.
// Nenhum segredo existe neste projeto: as variáveis aqui são só endereço,
// porta e caminho do banco. Porta padrão 3000, escuta só em localhost
// (127.0.0.1) por padrão: o radar é uma ferramenta local.

import { join } from 'node:path';
import { defaultDbPath } from './db.js';

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 65_535) return fallback;
  return parsed;
}

function parseAllowedHosts(value: string | undefined): string[] {
  if (!value) return [];
  // Nomes exatos, sem curinga: a allowlist da guarda anti-CSRF/
  // DNS-rebinding (src/local-guard.ts) só aceita loopback mais estes
  // nomes que o operador declarar conscientemente.
  return value
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host));
}

export const config = {
  host: process.env.SHADOW_AI_RADAR_HOST ?? '127.0.0.1',
  allowedHosts: parseAllowedHosts(process.env.SHADOW_AI_RADAR_ALLOWED_HOSTS),
  port: parsePort(process.env.SHADOW_AI_RADAR_PORT, 3000),
  dbPath: process.env.SHADOW_AI_RADAR_DB ?? defaultDbPath(),
  // Limite do arquivo de histórico enviado (10 MB). O limite do body
  // JSON da API é 1 MB (padrão do Fastify).
  maxHistoryBytes: 10 * 1024 * 1024,
  dataDir: join(defaultDbPath(), '..'),
} as const;
