// Rotas da API do Radar de Shadow AI.
//
// Princípios:
// - Consentimento explícito é pré-requisito de qualquer varredura real
//   (o corpo precisa de `consent: true`; sem isso, 400).
// - Nada sai da máquina: as rotas só leem/escrevem o SQLite local.
// - Nenhuma resposta inclui URL, título de página ou dado pessoal —
//   só domínio da ferramenta, contagens e risco.
// - Erro para o usuário é genérico + código estável (ver errors.ts).

import type Database from 'better-sqlite3';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { CATALOG, CATALOG_BY_ID, CATALOG_VERSION } from '../catalog.js';
import { config } from '../config.js';
import {
  auditLog,
  createScan,
  deleteScan,
  getFinding,
  getScan,
  insertFinding,
  listAudit,
  listFindings,
  listScans,
  updateFindingDecision,
} from '../db.js';
import { DEMO_COMPANY, DEMO_SEEDS, demoLastSeen, validateDemoSeeds } from '../demo.js';
import { badRequest, internalError, notFound, unprocessable } from '../errors.js';
import { buildReportCsv, buildReportHtml, buildReportJson, type ReportFormat } from '../report.js';
import { assessRisk, summarizeRisks, type AccountType } from '../risk.js';
import {
  findingDecisionSchema,
  findingIdParamSchema,
  historyScanBodySchema,
  processScanBodySchema,
  reportQuerySchema,
  scanIdParamSchema,
} from '../schemas.js';
import { HistoryScanError, scanHistoryBuffer } from '../scanners/history.js';
import { ProcessScanError, scanProcesses } from '../scanners/processes.js';

const ACTOR = 'operador-local';

interface PersistedFinding {
  toolId: string;
  toolName: string;
  category: string;
  occurrences: number;
  lastSeen: string | null;
  source: 'history' | 'processes' | 'demo';
  accountType: AccountType;
  approved: boolean;
}

function persistFindings(
  db: Database.Database,
  scanId: number,
  findings: PersistedFinding[],
): void {
  for (const finding of findings) {
    const tool = CATALOG_BY_ID.get(finding.toolId);
    if (!tool) continue; // defesa em profundidade: nunca persistir ferramenta fora do catálogo
    const assessment = assessRisk({
      tool,
      accountType: finding.accountType,
      approved: finding.approved,
      usageCount: finding.occurrences,
    });
    insertFinding(db, {
      scan_id: scanId,
      tool_id: finding.toolId,
      tool_name: finding.toolName,
      category: finding.category,
      occurrences: finding.occurrences,
      last_seen: finding.lastSeen,
      risk_score: assessment.score,
      risk_level: assessment.level,
      recommendation: assessment.recommendation,
      account_type: finding.accountType,
      approved: finding.approved ? 1 : 0,
      source: finding.source,
      reasons_json: JSON.stringify(assessment.reasons),
    });
  }
}

function scanSummary(db: Database.Database, scanId: number) {
  const scan = getScan(db, scanId);
  if (!scan) throw notFound('Varredura não encontrada.');
  const findings = listFindings(db, scanId);
  const assessments = findings.map((f) => ({
    score: f.risk_score,
    level: f.risk_level as 'baixo' | 'moderado' | 'alto' | 'critico',
    recommendation: f.recommendation as 'aprovar' | 'treinar' | 'monitorar' | 'bloquear',
    reasons: JSON.parse(f.reasons_json) as string[],
  }));
  return {
    scan,
    summary: summarizeRisks(assessments),
    findings: findings.map((f) => ({
      ...f,
      reasons: JSON.parse(f.reasons_json) as string[],
    })),
  };
}

function parseMultipartFields(
  fields: Record<string, string>,
): { consent: boolean; accountType: AccountType; approvedTools: string[]; sourceLabel: string } {
  const consent = fields.consent === 'true';
  const accountType = (['pessoal', 'corporativa', 'desconhecido'].includes(fields.accountType ?? '')
    ? fields.accountType
    : 'desconhecido') as AccountType;
  let approvedTools: string[] = [];
  if (fields.approvedTools) {
    try {
      const parsed: unknown = JSON.parse(fields.approvedTools);
      if (Array.isArray(parsed)) {
        approvedTools = parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      approvedTools = fields.approvedTools
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return {
    consent,
    accountType,
    approvedTools,
    sourceLabel: (fields.sourceLabel ?? 'Arquivo de histórico enviado').slice(0, 120),
  };
}

export function registerApiRoutes(fastify: FastifyInstance, db: Database.Database): void {
  fastify.get('/api/health', async () => ({
    status: 'ok',
    projeto: 'shadow-ai-radar',
    versaoCatalogo: CATALOG_VERSION,
    data: new Date().toISOString(),
  }));

  fastify.get('/api/catalog', async () => ({
    versao: CATALOG_VERSION,
    total: CATALOG.length,
    ferramentas: CATALOG,
  }));

  fastify.get('/api/scans', async () => ({ varreduras: listScans(db) }));

  fastify.get('/api/scans/:id', async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const params = scanIdParamSchema.safeParse(request.params);
    if (!params.success) throw badRequest('Identificador de varredura inválido.');
    return scanSummary(db, params.data.id);
  });

  fastify.get(
    '/api/scans/:id/report',
    async (
      request: FastifyRequest<{ Params: { id: string }; Querystring: { format?: string } }>,
      reply,
    ) => {
      const params = scanIdParamSchema.safeParse(request.params);
      if (!params.success) throw badRequest('Identificador de varredura inválido.');
      const query = reportQuerySchema.safeParse(request.query);
      if (!query.success) throw badRequest('Formato de relatório inválido. Use json, csv ou html.');
      const format: ReportFormat = query.data.format;
      const scan = getScan(db, params.data.id);
      if (!scan) throw notFound('Varredura não encontrada.');
      const findings = listFindings(db, scan.id);
      const data = {
        scan,
        findings,
        generatedAt: new Date().toISOString(),
        catalogVersion: CATALOG_VERSION,
      };
      if (format === 'csv') {
        return reply
          .type('text/csv; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="shadow-ai-radar-varredura-${scan.id}.csv"`)
          .send(buildReportCsv(data));
      }
      if (format === 'html') {
        return reply
          .type('text/html; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="shadow-ai-radar-varredura-${scan.id}.html"`)
          .send(buildReportHtml(data));
      }
      return reply
        .type('application/json; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="shadow-ai-radar-varredura-${scan.id}.json"`)
        .send(buildReportJson(data));
    },
  );

  fastify.delete('/api/scans/:id', async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const params = scanIdParamSchema.safeParse(request.params);
    if (!params.success) throw badRequest('Identificador de varredura inválido.');
    const scan = getScan(db, params.data.id);
    if (!scan) throw notFound('Varredura não encontrada.');
    deleteScan(db, params.data.id);
    auditLog(db, ACTOR, 'varredura_apagada', `Varredura #${params.data.id} apagada.`);
    return { apagada: true, id: params.data.id };
  });

  fastify.patch(
    '/api/findings/:id',
    async (request: FastifyRequest<{ Params: { id: string }; Body: unknown }>) => {
      const params = findingIdParamSchema.safeParse(request.params);
      if (!params.success) throw badRequest('Identificador de achado inválido.');
      const body = findingDecisionSchema.safeParse(request.body);
      if (!body.success) {
        throw badRequest(body.error.issues[0]?.message ?? 'Corpo da requisição inválido.');
      }
      const finding = getFinding(db, params.data.id);
      if (!finding) throw notFound('Achado não encontrado.');
      const tool = CATALOG_BY_ID.get(finding.tool_id);
      if (!tool) throw internalError();
      const accountType = body.data.accountType ?? (finding.account_type as AccountType);
      const approved = body.data.approved ?? finding.approved === 1;
      const assessment = assessRisk({
        tool,
        accountType,
        approved,
        usageCount: finding.occurrences,
      });
      updateFindingDecision(
        db,
        finding.id,
        body.data.decision,
        accountType,
        approved,
        assessment.score,
        assessment.level,
        assessment.recommendation,
        JSON.stringify(assessment.reasons),
      );
      auditLog(
        db,
        ACTOR,
        'decisao_registrada',
        `Ferramenta ${finding.tool_name} (achado #${finding.id}): decisão ${body.data.decision}.`,
      );
      const updated = getFinding(db, finding.id);
      return { ...updated, reasons: JSON.parse(updated?.reasons_json ?? '[]') as string[] };
    },
  );

  fastify.get('/api/audit', async () => ({ eventos: listAudit(db) }));

  // ---- Varredura de histórico (multipart: arquivo + campos) ----
  fastify.post(
    '/api/scans/history',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parts = request.parts();
      let fileBuffer: Buffer | null = null;
      const fields: Record<string, string> = {};
      for await (const part of parts) {
        if (part.type === 'file') {
          if (part.fieldname !== 'history') continue;
          fileBuffer = await part.toBuffer();
        } else {
          fields[part.fieldname] = typeof part.value === 'string' ? part.value : '';
        }
      }
      if (!fileBuffer) {
        throw badRequest(
          'Nenhum arquivo de histórico foi enviado. Envie o arquivo History (Chrome/Edge) ou places.sqlite (Firefox).',
          'ARQUIVO_AUSENTE',
        );
      }
      if (fileBuffer.length > config.maxHistoryBytes) {
        throw unprocessable('O arquivo de histórico é maior que 10 MB.', 'ARQUIVO_GRANDE');
      }
      const parsed = parseMultipartFields(fields);
      const validated = historyScanBodySchema.safeParse({
        consent: parsed.consent,
        accountType: parsed.accountType,
        approvedTools: parsed.approvedTools,
        sourceLabel: parsed.sourceLabel,
      });
      if (!validated.success) {
        throw badRequest(
          validated.error.issues[0]?.message ?? 'Consentimento explícito é obrigatório.',
          'CONSENTIMENTO_AUSENTE',
        );
      }
      let result;
      try {
        result = scanHistoryBuffer(fileBuffer);
      } catch (error) {
        if (error instanceof HistoryScanError) {
          throw unprocessable(error.message, error.code);
        }
        throw internalError();
      }
      const consentAt = new Date().toISOString();
      const scanId = createScan(db, {
        kind: 'history',
        source_label: `${validated.data.sourceLabel} (${result.browser})`,
        consent_at: consentAt,
        total_urls: result.totalUrls,
        matched_urls: result.matchedUrls,
      });
      persistFindings(
        db,
        scanId,
        result.matches.map((m) => ({
          toolId: m.toolId,
          toolName: m.toolName,
          category: m.category,
          occurrences: m.visits,
          lastSeen: m.lastSeen,
          source: 'history' as const,
          accountType: validated.data.accountType,
          approved: validated.data.approvedTools.includes(m.toolId),
        })),
      );
      auditLog(
        db,
        ACTOR,
        'varredura_historico',
        `Varredura #${scanId} de histórico (${result.browser}): ${result.totalUrls} URLs lidas, ${result.matches.length} ferramentas encontradas. Consentimento registrado.`,
      );
      reply.code(201);
      return scanSummary(db, scanId);
    },
  );

  // ---- Varredura de processos em execução ----
  fastify.post(
    '/api/scans/processes',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const validated = processScanBodySchema.safeParse(request.body);
      if (!validated.success) {
        throw badRequest(
          validated.error.issues[0]?.message ?? 'Consentimento explícito é obrigatório.',
          'CONSENTIMENTO_AUSENTE',
        );
      }
      let result;
      try {
        result = await scanProcesses();
      } catch (error) {
        if (error instanceof ProcessScanError) {
          throw unprocessable(error.message, 'PROCESSOS_INDISPONIVEIS');
        }
        throw internalError();
      }
      const consentAt = new Date().toISOString();
      const scanId = createScan(db, {
        kind: 'processes',
        source_label: `Processos em execução (${result.platform})`,
        consent_at: consentAt,
        total_urls: null,
        matched_urls: result.matches.length,
      });
      persistFindings(
        db,
        scanId,
        result.matches.map((m) => ({
          toolId: m.toolId,
          toolName: m.toolName,
          category: m.category,
          occurrences: m.processesSeen.length,
          lastSeen: null,
          source: 'processes' as const,
          accountType: validated.data.accountType,
          approved: validated.data.approvedTools.includes(m.toolId),
        })),
      );
      auditLog(
        db,
        ACTOR,
        'varredura_processos',
        `Varredura #${scanId} de processos: ${result.totalProcesses} processos listados, ${result.matches.length} ferramentas encontradas. Consentimento registrado.`,
      );
      reply.code(201);
      return scanSummary(db, scanId);
    },
  );

  // ---- Demonstração (dados fictícios, sem varrer a máquina) ----
  fastify.post('/api/demo/seed', async (_request, reply) => {
    const problems = validateDemoSeeds();
    if (problems.length > 0) throw internalError();
    const scanId = createScan(db, {
      kind: 'demo',
      source_label: DEMO_COMPANY,
      consent_at: null,
      total_urls: null,
      matched_urls: DEMO_SEEDS.length,
    });
    persistFindings(
      db,
      scanId,
      DEMO_SEEDS.map((seed) => {
        const tool = CATALOG_BY_ID.get(seed.toolId);
        return {
          toolId: seed.toolId,
          toolName: tool?.name ?? seed.toolId,
          category: tool?.category ?? 'chat',
          occurrences: seed.occurrences,
          lastSeen: demoLastSeen(seed.daysAgo),
          source: seed.source,
          accountType: seed.accountType,
          approved: seed.approved,
        };
      }),
    );
    auditLog(db, ACTOR, 'demonstracao_criada', `Varredura de demonstração #${scanId} criada (dados fictícios).`);
    reply.code(201);
    return scanSummary(db, scanId);
  });

  // (O handler de 404 e o handler global de erros vivem em server.ts,
  //  para não conflitar com o painel estático.)
}
