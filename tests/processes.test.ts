import { describe, expect, it } from 'vitest';
import {
  matchProcesses,
  parsePsOutput,
  parseTasklistOutput,
  scanProcesses,
} from '../src/scanners/processes';

describe('parsePsOutput', () => {
  it('extrai nomes de processo, um por linha', () => {
    const names = parsePsOutput('firefox\nChatGPT\n  cursor  \n\nsystemd\n');
    expect(names).toEqual(['firefox', 'ChatGPT', 'cursor', 'systemd']);
  });

  it('lista vazia não quebra', () => {
    expect(parsePsOutput('')).toEqual([]);
  });
});

describe('parseTasklistOutput', () => {
  it('extrai o nome do CSV do tasklist e tira o .exe', () => {
    const stdout = [
      '"System Idle Process","0","Services","0","8 K"',
      '"ChatGPT.exe","1234","Console","1","120.000 K"',
      '"cursor.exe","5678","Console","1","300.000 K"',
      '',
    ].join('\r\n');
    expect(parseTasklistOutput(stdout)).toEqual([
      'System Idle Process',
      'ChatGPT',
      'cursor',
    ]);
  });
});

describe('matchProcesses', () => {
  it('casa processos de IA Aplicada e agrega por ferramenta', () => {
    const matches = matchProcesses(['firefox', 'ChatGPT', 'cursor', 'cursor-helper', 'ollama', 'bash']);
    const ids = matches.map((m) => m.toolId);
    expect(ids).toContain('chatgpt');
    expect(ids).toContain('cursor');
    expect(ids).toContain('ollama');
    expect(ids).not.toContain('firefox');
    const cursor = matches.find((m) => m.toolId === 'cursor');
    // 'cursor' e 'cursor-helper' são processos distintos da mesma ferramenta.
    expect(cursor?.processesSeen).toHaveLength(2);
  });

  it('não repete a ferramenta para o mesmo processo', () => {
    const matches = matchProcesses(['ollama', 'ollama', 'ollama']);
    expect(matches).toHaveLength(1);
    expect(matches[0].processesSeen).toEqual(['ollama']);
  });

  it('lista vazia não quebra', () => {
    expect(matchProcesses([])).toEqual([]);
  });
});

describe('scanProcesses (ao vivo, nesta máquina)', () => {
  it('lista processos sem lançar erro e devolve a contagem', async () => {
    const result = await scanProcesses();
    expect(result.totalProcesses).toBeGreaterThan(0);
    expect(Array.isArray(result.matches)).toBe(true);
    expect(['linux', 'darwin', 'win32']).toContain(result.platform);
  });
});
