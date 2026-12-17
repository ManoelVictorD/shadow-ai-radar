// Regressão da auditoria especializada de 2026-12-17: com a demonstração
// semeada (12 achados), 0/12 blips do radar e 0/12 itens da lista eram
// focáveis por teclado — a jornada por Tab pulava radar e lista inteiros.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("auditoria especializada 2026-12-17 — teclado no painel", () => {
  it("blip do radar é focável, responde a Enter/Espaço e expõe estado", () => {
    const radar = ler("panel-src/components/Radar.tsx");
    expect(radar).toContain("tabIndex={0}");
    expect(radar).toContain("onKeyDown");
    expect(radar).toContain("aria-pressed={selected}");
    // role="img" no contêiner esconderia os botões filhos da árvore de acessibilidade.
    expect(radar).not.toContain('role="img"');
  });

  it("item da lista de achados é botão de verdade, não li clicável", () => {
    const app = ler("panel-src/App.tsx");
    expect(app).toMatch(/<button[^>]*className=\{`finding-item/);
    expect(app).toContain("aria-pressed={f.id === selectedId}");
    expect(app).toContain("aria-pressed={selected.decision === d}");
  });

  it("foco visível e movimento reduzido existem no CSS do painel", () => {
    const css = ler("panel-src/styles.css");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });
});
