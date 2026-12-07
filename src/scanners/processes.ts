// Varredura de processos em execução.
//
// Lista os processos do sistema e cruza com os apps desktop de IA Aplicada
// do catálogo (ChatGPT, Claude, Cursor, Ollama, LM Studio...).
//
// Segurança: o comando é executado com `execFile` (sem shell) e argumentos
// fixos — nenhum dado do usuário chega ao comando. A saída é apenas uma
// lista de NOMES de processo; nada mais é lido do sistema. Timeout de 10s.
//
// Limite honesto: só detecta o app desktop quando ele está RODANDO no
// momento da varredura e quando o nome do processo é conhecido. App
// instalado mas fechado, app web (só no navegador) e app renomeado não
// aparecem aqui — o histórico cobre a parte web.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { findToolsByProcessName, type CatalogTool } from '../catalog.js';

const execFileAsync = promisify(execFile);

export interface ProcessMatch {
  toolId: string;
  toolName: string;
  category: string;
  /** Nomes de processo distintos que bateram com a ferramenta. */
  processesSeen: string[];
}

export interface ProcessScanResult {
  platform: NodeJS.Platform;
  /** Quantos processos foram listados (antes do cruzamento). */
  totalProcesses: number;
  matches: ProcessMatch[];
}

export class ProcessScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProcessScanError';
  }
}

/** Extrai os nomes de processo da saída de `ps -eo comm=` (Linux/macOS). */
export function parsePsOutput(stdout: string): string[] {
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.length <= 256);
}

/** Extrai os nomes de processo da saída de `tasklist /FO CSV /NH` (Windows). */
export function parseTasklistOutput(stdout: string): string[] {
  const names: string[] = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Formato CSV: "nome.exe","PID","Tipo de sessão",...
    const match = trimmed.match(/^"([^"]+)"/);
    if (match?.[1]) names.push(match[1].replace(/\.exe$/i, ''));
  }
  return names;
}

/** Cruza nomes de processo com o catálogo e agrega por ferramenta. */
export function matchProcesses(processNames: string[]): ProcessMatch[] {
  const byTool = new Map<string, ProcessMatch>();
  const seenTools = new Set<string>();
  for (const name of processNames) {
    const tools: CatalogTool[] = findToolsByProcessName(name);
    for (const tool of tools) {
      const key = `${tool.id}:${name.toLowerCase()}`;
      if (seenTools.has(key)) continue;
      seenTools.add(key);
      const existing = byTool.get(tool.id);
      if (existing) {
        if (!existing.processesSeen.includes(name)) existing.processesSeen.push(name);
      } else {
        byTool.set(tool.id, {
          toolId: tool.id,
          toolName: tool.name,
          category: tool.category,
          processesSeen: [name],
        });
      }
    }
  }
  return [...byTool.values()].sort((a, b) => a.toolName.localeCompare(b.toolName, 'pt-BR'));
}

export async function scanProcesses(): Promise<ProcessScanResult> {
  const platform = process.platform;
  try {
    if (platform === 'win32') {
      const { stdout } = await execFileAsync('tasklist', ['/FO', 'CSV', '/NH'], {
        timeout: 10_000,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
      });
      const names = parseTasklistOutput(stdout);
      return { platform, totalProcesses: names.length, matches: matchProcesses(names) };
    }
    if (platform === 'linux' || platform === 'darwin') {
      const { stdout } = await execFileAsync('ps', ['-eo', 'comm='], {
        timeout: 10_000,
        maxBuffer: 10 * 1024 * 1024,
      });
      const names = parsePsOutput(stdout);
      return { platform, totalProcesses: names.length, matches: matchProcesses(names) };
    }
    throw new ProcessScanError(
      `Plataforma não suportada para varredura de processos: ${platform}. Use a varredura de histórico.`,
    );
  } catch (error) {
    if (error instanceof ProcessScanError) throw error;
    throw new ProcessScanError(
      'Não foi possível listar os processos do sistema. Verifique as permissões e tente de novo.',
    );
  }
}
