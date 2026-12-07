// Persistência local (SQLite, via better-sqlite3).
//
// Tudo fica na máquina de quem roda a varredura: nada é enviado para
// servidor algum. O banco guarda apenas o ESSENCIAL para o radar:
// - varreduras: quando, de que fonte, com consentimento registrado;
// - achados: ferramenta encontrada, contagem de ocorrências e risco;
// - decisões: o que o DPO/dono decidiu sobre cada ferramenta;
// - auditoria: trilha só de acréscimo (quem fez o quê e quando).
//
// NUNCA são guardados: URLs completas, títulos de páginas, conteúdo de
// mensagens, nomes de arquivos locais, nomes de usuário ou qualquer dado
// pessoal. Só o domínio da ferramenta + a contagem de visitas.

import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ScanRow {
  id: number;
  created_at: string;
  kind: 'history' | 'processes' | 'demo';
  source_label: string;
  consent_at: string | null;
  total_urls: number | null;
  matched_urls: number | null;
  status: 'concluida' | 'falha';
}

export interface FindingRow {
  id: number;
  scan_id: number;
  tool_id: string;
  tool_name: string;
  category: string;
  occurrences: number;
  last_seen: string | null;
  risk_score: number;
  risk_level: string;
  recommendation: string;
  account_type: string;
  approved: number;
  decision: string | null;
  decision_at: string | null;
  source: 'history' | 'processes' | 'demo';
  reasons_json: string;
}

export interface AuditRow {
  id: number;
  created_at: string;
  actor: string;
  action: string;
  detail: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('history', 'processes', 'demo')),
  source_label TEXT NOT NULL,
  consent_at TEXT,
  total_urls INTEGER,
  matched_urls INTEGER,
  status TEXT NOT NULL DEFAULT 'concluida' CHECK (status IN ('concluida', 'falha'))
);
CREATE TABLE IF NOT EXISTS findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scan_id INTEGER NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  tool_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  category TEXT NOT NULL,
  occurrences INTEGER NOT NULL DEFAULT 1 CHECK (occurrences >= 0),
  last_seen TEXT,
  risk_score INTEGER NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  risk_level TEXT NOT NULL CHECK (risk_level IN ('baixo', 'moderado', 'alto', 'critico')),
  recommendation TEXT NOT NULL CHECK (recommendation IN ('aprovar', 'treinar', 'monitorar', 'bloquear')),
  account_type TEXT NOT NULL CHECK (account_type IN ('pessoal', 'corporativa', 'desconhecido')),
  approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  decision TEXT CHECK (decision IS NULL OR decision IN ('aprovar', 'treinar', 'monitorar', 'bloquear')),
  decision_at TEXT,
  source TEXT NOT NULL CHECK (source IN ('history', 'processes', 'demo')),
  reasons_json TEXT NOT NULL DEFAULT '[]',
  UNIQUE (scan_id, tool_id, source)
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_findings_scan ON findings(scan_id);
CREATE INDEX IF NOT EXISTS idx_findings_tool ON findings(tool_id);
`;

export function defaultDbPath(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  // Em produção (dist/): ../data ; em testes, o caminho é passado explicitamente.
  return join(here, '..', 'data', 'shadow-ai-radar.db');
}

export function openDb(dbPath: string = defaultDbPath()): Database.Database {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

/** Registra um evento na trilha de auditoria (só de acréscimo). */
export function auditLog(
  db: Database.Database,
  actor: string,
  action: string,
  detail: string,
): void {
  db.prepare(
    'INSERT INTO audit (created_at, actor, action, detail) VALUES (?, ?, ?, ?)',
  ).run(new Date().toISOString(), actor, action, detail);
}

export function createScan(
  db: Database.Database,
  scan: Omit<ScanRow, 'id' | 'created_at' | 'status'> & { status?: ScanRow['status'] },
): number {
  const result = db
    .prepare(
      `INSERT INTO scans (created_at, kind, source_label, consent_at, total_urls, matched_urls, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      new Date().toISOString(),
      scan.kind,
      scan.source_label,
      scan.consent_at,
      scan.total_urls,
      scan.matched_urls,
      scan.status ?? 'concluida',
    );
  return Number(result.lastInsertRowid);
}

export function insertFinding(
  db: Database.Database,
  finding: Omit<FindingRow, 'id' | 'decision' | 'decision_at'>,
): number {
  const result = db
    .prepare(
      `INSERT INTO findings
        (scan_id, tool_id, tool_name, category, occurrences, last_seen, risk_score,
         risk_level, recommendation, account_type, approved, source, reasons_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      finding.scan_id,
      finding.tool_id,
      finding.tool_name,
      finding.category,
      finding.occurrences,
      finding.last_seen,
      finding.risk_score,
      finding.risk_level,
      finding.recommendation,
      finding.account_type,
      finding.approved,
      finding.source,
      finding.reasons_json,
    );
  return Number(result.lastInsertRowid);
}

export function listScans(db: Database.Database): ScanRow[] {
  return db.prepare('SELECT * FROM scans ORDER BY id DESC LIMIT 50').all() as ScanRow[];
}

export function getScan(db: Database.Database, id: number): ScanRow | undefined {
  return db.prepare('SELECT * FROM scans WHERE id = ?').get(id) as ScanRow | undefined;
}

export function listFindings(db: Database.Database, scanId: number): FindingRow[] {
  return db
    .prepare('SELECT * FROM findings WHERE scan_id = ? ORDER BY risk_score DESC, occurrences DESC')
    .all(scanId) as FindingRow[];
}

export function getFinding(db: Database.Database, id: number): FindingRow | undefined {
  return db.prepare('SELECT * FROM findings WHERE id = ?').get(id) as FindingRow | undefined;
}

export function updateFindingDecision(
  db: Database.Database,
  id: number,
  decision: string,
  accountType: string,
  approved: boolean,
  riskScore: number,
  riskLevel: string,
  recommendation: string,
  reasonsJson: string,
): void {
  db.prepare(
    `UPDATE findings
     SET decision = ?, decision_at = ?, account_type = ?, approved = ?,
         risk_score = ?, risk_level = ?, recommendation = ?, reasons_json = ?
     WHERE id = ?`,
  ).run(
    decision,
    new Date().toISOString(),
    accountType,
    approved ? 1 : 0,
    riskScore,
    riskLevel,
    recommendation,
    reasonsJson,
    id,
  );
}

export function deleteScan(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM scans WHERE id = ?').run(id);
}

export function listAudit(db: Database.Database, limit = 100): AuditRow[] {
  return db
    .prepare('SELECT * FROM audit ORDER BY id DESC LIMIT ?')
    .all(limit) as AuditRow[];
}
