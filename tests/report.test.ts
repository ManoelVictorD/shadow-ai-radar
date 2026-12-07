import { describe, expect, it } from 'vitest';
import { buildReportCsv, buildReportHtml, buildReportJson } from '../src/report';
import type { FindingRow, ScanRow } from '../src/db';

const scan: ScanRow = {
  id: 7,
  created_at: '2026-12-07T10:00:00.000Z',
  kind: 'history',
  source_label: 'Arquivo de histórico enviado (chrome)',
  consent_at: '2026-12-07T10:00:00.000Z',
  total_urls: 1200,
  matched_urls: 42,
  status: 'concluida',
};

function finding(overrides: Partial<FindingRow>): FindingRow {
  return {
    id: 1,
    scan_id: 7,
    tool_id: 'chatgpt',
    tool_name: 'ChatGPT',
    category: 'chat',
    occurrences: 42,
    last_seen: '2026-12-06T10:00:00.000Z',
    risk_score: 82,
    risk_level: 'critico',
    recommendation: 'bloquear',
    account_type: 'pessoal',
    approved: 0,
    decision: null,
    decision_at: null,
    source: 'history',
    reasons_json: JSON.stringify(['Conta pessoal: fora do controle da empresa (sem SSO, sem retenção gerenciada) +12.']),
    ...overrides,
  };
}

const data = {
  scan,
  findings: [
    finding({}),
    finding({
      id: 2,
      tool_id: 'ollama',
      tool_name: 'Ollama',
      category: 'chat',
      occurrences: 5,
      risk_score: 12,
      risk_level: 'baixo',
      recommendation: 'aprovar',
      account_type: 'corporativa',
      approved: 1,
      source: 'processes',
    }),
  ],
  generatedAt: '2026-12-07T10:30:00.000Z',
  catalogVersion: '2026.12.07',
};

describe('relatório JSON', () => {
  it('inclui resumo, achados e o aviso de limites', () => {
    const parsed = JSON.parse(buildReportJson(data)) as {
      resumo: { totalFerramentas: number; critico: number; baixo: number };
      achados: { ferramenta: string; motivos: string[] }[];
      aviso: string;
    };
    expect(parsed.resumo.totalFerramentas).toBe(2);
    expect(parsed.resumo.critico).toBe(1);
    expect(parsed.resumo.baixo).toBe(1);
    expect(parsed.achados[0].ferramenta).toBe('ChatGPT');
    expect(parsed.achados[0].motivos.length).toBeGreaterThan(0);
    expect(parsed.aviso).toContain('Limites');
  });
});

describe('relatório CSV', () => {
  it('usa ponto e vírgula, escapa aspas e não inclui URL', () => {
    const tricky = finding({
      id: 3,
      tool_name: 'Ferramenta "X;Y"',
      tool_id: 'tricky',
      risk_score: 10,
      risk_level: 'baixo',
      recommendation: 'aprovar',
    });
    const csv = buildReportCsv({ ...data, findings: [tricky] });
    const lines = csv.trim().split('\n');
    expect(lines[0]).toContain('ferramenta;categoria;ocorrencias');
    expect(lines[1]).toContain('"Ferramenta ""X;Y"""');
    expect(csv).not.toContain('http');
  });

  it('lista vazia gera só o cabeçalho', () => {
    const csv = buildReportCsv({ ...data, findings: [] });
    expect(csv.trim().split('\n')).toHaveLength(1);
  });
});

describe('relatório HTML', () => {
  it('escapa HTML e inclui o aviso de limites', () => {
    const evil = finding({
      id: 4,
      tool_name: '<script>alert(1)</script>',
      tool_id: 'evil',
      risk_score: 10,
      risk_level: 'baixo',
      recommendation: 'aprovar',
    });
    const html = buildReportHtml({ ...data, findings: [evil] });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Limites honestos');
    expect(html).toContain('varredura #7');
  });
});
