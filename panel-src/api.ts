// Cliente tipado da API local. Nada aqui sai da máquina: todas as rotas
// são do servidor local (mesma origem).

export type RiskLevel = 'baixo' | 'moderado' | 'alto' | 'critico';
export type Recommendation = 'aprovar' | 'treinar' | 'monitorar' | 'bloquear';
export type AccountType = 'pessoal' | 'corporativa' | 'desconhecido';

export interface CatalogTool {
  id: string;
  name: string;
  vendor: string;
  category: string;
  domains: string[];
  desktopProcesses: string[];
  dataTypes: string[];
  trainsOnFreeTier: string;
  retentionNote: string;
  baseRisk: number;
  notes: string;
}

export interface Finding {
  id: number;
  scan_id: number;
  tool_id: string;
  tool_name: string;
  category: string;
  occurrences: number;
  last_seen: string | null;
  risk_score: number;
  risk_level: RiskLevel;
  recommendation: Recommendation;
  account_type: AccountType;
  approved: number;
  decision: Recommendation | null;
  decision_at: string | null;
  source: 'history' | 'processes' | 'demo';
  reasons: string[];
}

export interface ScanRow {
  id: number;
  created_at: string;
  kind: 'history' | 'processes' | 'demo';
  source_label: string;
  consent_at: string | null;
  total_urls: number | null;
  matched_urls: number | null;
  status: string;
}

export interface ScanSummary {
  scan: ScanRow;
  summary: {
    total: number;
    critico: number;
    alto: number;
    moderado: number;
    baixo: number;
    averageScore: number;
    worstScore: number;
  };
  findings: Finding[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string };
}

async function handle<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Falha na requisição (${response.status}).`;
    try {
      const body = (await response.json()) as ApiErrorBody;
      if (body.error?.message) message = body.error.message;
    } catch {
      // Resposta sem JSON: mantém a mensagem genérica.
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function fetchHealth(): Promise<{ status: string; versaoCatalogo: string }> {
  const response = await fetch('/api/health');
  return handle(response);
}

export async function fetchCatalog(): Promise<{ versao: string; total: number; ferramentas: CatalogTool[] }> {
  const response = await fetch('/api/catalog');
  return handle(response);
}

export async function fetchScans(): Promise<{ varreduras: ScanRow[] }> {
  const response = await fetch('/api/scans');
  return handle(response);
}

export async function fetchScan(id: number): Promise<ScanSummary> {
  const response = await fetch(`/api/scans/${id}`);
  return handle(response);
}

export async function deleteScan(id: number): Promise<void> {
  const response = await fetch(`/api/scans/${id}`, { method: 'DELETE' });
  await handle(response);
}

export async function seedDemo(): Promise<ScanSummary> {
  const response = await fetch('/api/demo/seed', { method: 'POST' });
  return handle(response);
}

export async function scanProcesses(
  consent: boolean,
  accountType: AccountType,
  approvedTools: string[],
): Promise<ScanSummary> {
  const response = await fetch('/api/scans/processes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consent, accountType, approvedTools }),
  });
  return handle(response);
}

export async function scanHistory(
  file: File,
  consent: boolean,
  accountType: AccountType,
  approvedTools: string[],
  sourceLabel: string,
): Promise<ScanSummary> {
  const form = new FormData();
  form.append('history', file);
  form.append('consent', String(consent));
  form.append('accountType', accountType);
  form.append('approvedTools', JSON.stringify(approvedTools));
  form.append('sourceLabel', sourceLabel);
  const response = await fetch('/api/scans/history', { method: 'POST', body: form });
  return handle(response);
}

export async function decideFinding(
  id: number,
  decision: Recommendation,
  accountType: AccountType,
  approved: boolean,
): Promise<Finding> {
  const response = await fetch(`/api/findings/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, accountType, approved }),
  });
  return handle(response);
}

export function reportUrl(scanId: number, format: 'json' | 'csv' | 'html'): string {
  return `/api/scans/${scanId}/report?format=${format}`;
}
