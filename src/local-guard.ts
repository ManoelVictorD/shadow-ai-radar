// Guarda anti-CSRF/DNS-rebinding da API local (auditoria 13/12, item 4).
//
// O radar escuta em loopback e a API não tem autenticação (ferramenta
// local, um operador). Sem esta guarda, um site malicioso aberto no
// mesmo navegador poderia tentar: (a) CSRF — requisição simples
// cross-origin para POST /api/demo/seed ou DELETE; (b) DNS-rebinding —
// domínio do atacante resolvendo para 127.0.0.1 vira "mesma origem" e
// lê/apaga/varre processos. O padrão é o do reforma-mcp (allowlist de
// Origin loopback), reforçado com allowlist de Host, que é o que barra
// o rebinding (o Host chega com o domínio do atacante).
//
// Regras para toda rota /api/*:
// - Host precisa ser loopback (localhost, 127.0.0.0/8, ::1) ou estar na
//   allowlist explícita do operador (SHADOW_AI_RADAR_ALLOWED_HOSTS,
//   nomes exatos, sem curinga — para quem expõe na rede conscientemente
//   e acessa por um nome próprio; ver config.ts).
// - Origin, quando presente, precisa ser http(s) de host permitido.
//   Ausente é aceito (curl/ferramenta local sem navegador; o Host já
//   foi conferido). Origin "null" ou malformado é rejeitado.
// - Sec-Fetch-Site: cross-site é rejeitado (o navegador o envia e a
//   página não consegue forjá-lo; o painel é same-origin).
// Qualquer falha: 403 genérico, antes de qualquer rota executar.

import type { FastifyInstance, FastifyRequest } from 'fastify';

function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true;
  const ipv4 = /^127\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ipv4) return false;
  return ipv4.slice(1).every((octeto) => Number(octeto) <= 255);
}

function isAllowedHostname(hostname: string, extraHosts: readonly string[]): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return isLoopbackHostname(host) || extraHosts.includes(host);
}

/** Extrai o hostname de um header Host (com ou sem porta; IPv6 com []). */
function hostnameFromHostHeader(hostHeader: string | undefined): string | null {
  if (!hostHeader) return null;
  const valor = hostHeader.trim();
  if (valor.startsWith('[')) {
    const fim = valor.indexOf(']');
    return fim === -1 ? null : valor.slice(1, fim);
  }
  const semPorta = valor.split(':')[0] ?? '';
  return semPorta.length > 0 ? semPorta : null;
}

export function isAllowedRequest(
  request: Pick<FastifyRequest, 'headers'>,
  extraHosts: readonly string[] = [],
): boolean {
  const hostname = hostnameFromHostHeader(request.headers.host);
  if (hostname === null || !isAllowedHostname(hostname, extraHosts)) {
    return false;
  }

  const origin = request.headers.origin;
  if (origin !== undefined) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      return false;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    if (!isAllowedHostname(url.hostname, extraHosts)) return false;
  }

  const secFetchSite = request.headers['sec-fetch-site'];
  if (secFetchSite === 'cross-site') return false;

  return true;
}

export function registerLocalGuard(
  fastify: FastifyInstance,
  extraHosts: readonly string[] = [],
): void {
  fastify.addHook('onRequest', async (request, reply) => {
    const caminho = request.url.split('?')[0] ?? '';
    if (!caminho.startsWith('/api/')) return;
    if (isAllowedRequest(request, extraHosts)) return;
    request.log.warn(
      { host: request.headers.host, origin: request.headers.origin },
      'Requisição à API rejeitada pela guarda de origem local (CSRF/DNS-rebinding)',
    );
    await reply.code(403).send({
      error: {
        code: 'ORIGEM_NAO_PERMITIDA',
        message:
          'A API do radar só aceita requisições da própria máquina (localhost). ' +
          'Acesse pelo painel local; para expor na rede, configure SHADOW_AI_RADAR_ALLOWED_HOSTS.',
        requestId: request.id,
      },
    });
  });
}
