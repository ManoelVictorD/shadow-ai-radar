// elevacao.test.ts — onda 7 (16/12/2026, piso A85/A88/A89): snapshot
// estrutural da página, guarda anti-innerHTML dinâmico e teto de monolito
// de UI (<=800 linhas). Axe/visual/performance rodam em
// scripts/elevacao-ui.mjs no CI; coverage/mutação têm comandos próprios.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const SCAN = ["src", "panel-src"];
const HTML = "panel-src/index.html";

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(join(RAIZ, dir))) {
    const rel = `${dir}/${nome}`;
    if (statSync(join(RAIZ, rel)).isDirectory()) out.push(...arquivos(rel));
    else out.push(rel);
  }
  return out;
}

describe("elevação onda 7", () => {
  it("snapshot estrutural da página (ids em ordem, um h1)", () => {
    const html = readFileSync(join(RAIZ, HTML), "utf8");
    const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toMatchSnapshot();
    expect((html.match(/<h1[ >]/g) ?? []).length).toBeLessThanOrEqual(1);
    expect(html).toContain('lang="pt-BR"');
  });

  it("nenhum innerHTML dinâmico/eval em src (texto via textContent/JSX)", () => {
    for (const dir of SCAN) {
      for (const rel of arquivos(dir)) {
        if (!/\.(ts|tsx|js|mjs)$/.test(rel) || /\.test\./.test(rel)) continue;
        const codigo = readFileSync(join(RAIZ, rel), "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\/\/.*$/gm, "");
        expect(codigo, rel).not.toMatch(/\.(innerHTML|outerHTML)\s*\+?=/);
        expect(codigo, rel).not.toMatch(/insertAdjacentHTML\s*\(/);
        expect(codigo, rel).not.toMatch(/\beval\s*\(/);
        expect(codigo, rel).not.toContain("dangerouslySetInnerHTML");
      }
    }
  });

  it("nenhum arquivo de UI acima de 800 linhas (A89)", () => {
    for (const dir of SCAN) {
      for (const rel of arquivos(dir)) {
        if (!/\.(tsx|jsx|html)$/.test(rel) || /\.test\./.test(rel)) continue;
        const linhas = readFileSync(join(RAIZ, rel), "utf8").split("\n").length;
        expect(linhas, rel).toBeLessThanOrEqual(800);
      }
    }
  });
});

// Fronteiras exatas do motor de risco (matam mutantes >= virando >).
import { assessRisk } from "../src/risk.js";
import type { CatalogTool } from "../src/catalog.js";

describe("elevação onda 7 — fronteiras de risco", () => {
  const tool = (baseRisk: number): CatalogTool => ({
    id: "sintetica", name: "Sintética", vendor: "Teste", category: "chat",
    domains: [], desktopProcesses: [], dataTypes: ["texto"],
    trainsOnFreeTier: "nao", retentionNote: "teste", baseRisk, notes: "teste",
  });
  it("score exatamente 75 é crítico; exatamente 25 é moderado", () => {
    // corporativa -10: baseRisk 85 -> 75; baseRisk 35 -> 25.
    const critico = assessRisk({ tool: tool(85), accountType: "corporativa", approved: false, usageCount: 0 });
    expect(critico.score).toBe(75);
    expect(critico.level).toBe("critico");
    const moderado = assessRisk({ tool: tool(35), accountType: "corporativa", approved: false, usageCount: 0 });
    expect(moderado.score).toBe(25);
    expect(moderado.level).toBe("moderado");
  });
});
