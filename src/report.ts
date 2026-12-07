// Exportação de relatório (JSON, CSV e HTML imprimível).
//
// O relatório é o entregável do radar: o DPO leva os achados para a
// reunião de governança. Nenhum dos formatos inclui URL, título de página
// ou qualquer dado além do domínio da ferramenta e das contagens — o mesmo
// princípio de minimização da varredura vale para o relatório.

import type { FindingRow, ScanRow } from './db.js';
import { RISK_LEVEL_LABELS, RECOMMENDATION_LABELS } from './risk.js';

export type ReportFormat = 'json' | 'csv' | 'html';

export interface ReportData {
  scan: ScanRow;
  findings: FindingRow[];
  generatedAt: string;
  catalogVersion: string;
}

export function buildReportJson(data: ReportData): string {
  const findings = data.findings.map((f) => ({
    ferramenta: f.tool_name,
    categoria: f.category,
    ocorrencias: f.occurrences,
    ultimaOcorrencia: f.last_seen,
    pontuacaoRisco: f.risk_score,
    nivelRisco: f.risk_level,
    recomendacao: f.recommendation,
    tipoConta: f.account_type,
    aprovada: f.approved === 1,
    decisao: f.decision,
    fonte: f.source,
    motivos: JSON.parse(f.reasons_json) as string[],
  }));
  return JSON.stringify(
    {
      projeto: 'shadow-ai-radar',
      versaoCatalogo: data.catalogVersion,
      geradoEm: data.generatedAt,
      varredura: {
        id: data.scan.id,
        tipo: data.scan.kind,
        origem: data.scan.source_label,
        criadaEm: data.scan.created_at,
        consentimentoEm: data.scan.consent_at,
        totalUrlsLidas: data.scan.total_urls,
        urlsDeFerramentasDeIA: data.scan.matched_urls,
      },
      resumo: {
        totalFerramentas: findings.length,
        critico: findings.filter((f) => f.nivelRisco === 'critico').length,
        alto: findings.filter((f) => f.nivelRisco === 'alto').length,
        moderado: findings.filter((f) => f.nivelRisco === 'moderado').length,
        baixo: findings.filter((f) => f.nivelRisco === 'baixo').length,
      },
      achados: findings,
      aviso:
        'Varredura local com base em catálogo curado. Não detecta uso em celular, em outro computador, em navegação anônima nem ferramentas fora do catálogo. Ver README.md, seção "Limites honestos".',
    },
    null,
    2,
  );
}

function csvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  // Escapa aspas duplicando e envolve em aspas quando há separador, quebra ou aspa.
  if (/[",\n\r;]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildReportCsv(data: ReportData): string {
  const header = [
    'ferramenta',
    'categoria',
    'ocorrencias',
    'ultima_ocorrencia',
    'pontuacao_risco',
    'nivel_risco',
    'recomendacao',
    'tipo_conta',
    'aprovada',
    'decisao',
    'fonte',
  ].join(';');
  const lines = data.findings.map((f) =>
    [
      csvCell(f.tool_name),
      csvCell(f.category),
      csvCell(f.occurrences),
      csvCell(f.last_seen),
      csvCell(f.risk_score),
      csvCell(f.risk_level),
      csvCell(f.recommendation),
      csvCell(f.account_type),
      csvCell(f.approved === 1 ? 'sim' : 'nao'),
      csvCell(f.decision),
      csvCell(f.source),
    ].join(';'),
  );
  return [header, ...lines].join('\n') + '\n';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReportHtml(data: ReportData): string {
  const rows = data.findings
    .map(
      (f) => `<tr>
        <td>${escapeHtml(f.tool_name)}</td>
        <td>${escapeHtml(f.category)}</td>
        <td>${f.occurrences}</td>
        <td>${f.last_seen ? escapeHtml(f.last_seen.slice(0, 10)) : '—'}</td>
        <td><strong>${f.risk_score}</strong> (${escapeHtml(RISK_LEVEL_LABELS[f.risk_level as keyof typeof RISK_LEVEL_LABELS] ?? f.risk_level)})</td>
        <td>${escapeHtml(RECOMMENDATION_LABELS[f.recommendation as keyof typeof RECOMMENDATION_LABELS] ?? f.recommendation)}</td>
        <td>${escapeHtml(f.account_type)}</td>
        <td>${f.approved === 1 ? 'Sim' : 'Não'}</td>
        <td>${f.decision ? escapeHtml(f.decision) : '—'}</td>
      </tr>`,
    )
    .join('\n');
  const generated = escapeHtml(data.generatedAt);
  const source = escapeHtml(data.scan.source_label);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Relatório Shadow AI — varredura #${data.scan.id}</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #052e16; margin: 2rem; }
  h1 { font-size: 1.4rem; } h2 { font-size: 1.1rem; margin-top: 2rem; }
  table { border-collapse: collapse; width: 100%; font-size: 0.9rem; }
  th, td { border: 1px solid #a3a380; padding: 0.4rem 0.6rem; text-align: left; }
  th { background: #052e16; color: #fafaf9; }
  .aviso { background: #fef3c7; border: 1px solid #d97706; padding: 0.8rem; margin-top: 2rem; font-size: 0.9rem; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>Radar de Shadow AI — Relatório da varredura #${data.scan.id}</h1>
<p>Gerado em ${generated} · Origem: ${source} · Tipo: ${escapeHtml(data.scan.kind)} · Versão do catálogo: ${escapeHtml(data.catalogVersion)}</p>
<h2>Ferramentas de IA Aplicada encontradas (${data.findings.length})</h2>
<table>
<thead><tr><th>Ferramenta</th><th>Categoria</th><th>Ocorrências</th><th>Última</th><th>Risco</th><th>Recomendação</th><th>Conta</th><th>Aprovada</th><th>Decisão</th></tr></thead>
<tbody>${rows || '<tr><td colspan="9">Nenhuma ferramenta de IA Aplicada conhecida foi encontrada nesta varredura.</td></tr>'}</tbody>
</table>
<div class="aviso"><strong>Limites honestos:</strong> esta varredura é local e baseada num catálogo curado. Ela não detecta uso em celular, em outro computador, em navegação anônima, nem ferramentas fora do catálogo. Ausência de achado não é prova de ausência de uso. Ver o README do projeto, seção "Limites honestos".</div>
</body>
</html>
`;
}
