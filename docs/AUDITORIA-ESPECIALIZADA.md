# Auditoria especializada — 2026-12-17

HEAD auditado: `beeb3436f92dded7376dd98faf4219fde7421dee` (remoto, lido ao vivo antes da passada).
Método: captura desktop/tablet/mobile olhada contra rubrica (sobreposição, fora de card, corte,
overflow, colisão de rótulo, estado vazio, `[object]`, data pt-BR), axe-core WCAG 2.1 AA no servidor
real com demonstração semeada, jornada de teclado (18 Tabs), suíte completa antes e depois.

## Defeitos encontrados e corrigidos nesta passada

1. **Teclado não alcançava radar nem lista**: com a demonstração semeada (12 achados), 0/12 blips do
   radar e 0/12 itens da lista eram focáveis; a jornada por Tab pulava as duas superfícies e o
   contêiner do radar usava `role="img"`, escondendo os botões filhos. Correção: blip focável com
   Enter/Espaço e `aria-pressed`, contêiner `role="group"`, item da lista virou `<button>` real,
   botões de decisão com `aria-pressed`. Re-verificação: 12/12 blips e 12/12 itens focáveis.
2. **Sem foco visível nem movimento reduzido**: nenhum `:focus-visible` próprio e a varredura do
   radar girava sem respeitar `prefers-reduced-motion`. Correção no CSS do painel.
3. Regressão nomeada pelo erro real em `tests/auditoria-especializada.test.ts` (3 testes).

Observação honesta: a captura estática do painel (sem API) mostra o banner "Falha na requisição
(404)" e 2 erros de console por viewport — artefato de servir `dist/panel` sem o Fastify. No
servidor real o console é zero (antes e depois) e o estado vazio orienta carregar a demonstração.

## Vereditos

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Arquétipo próprio: radar circular por setores de categoria (centro = crítico), metáfora do domínio. Assinatura de layout (16 tokens) contra os 87 projetos de `padrao-por-projeto.json`: semelhança máxima 0,200 (vitrine-falsa), abaixo do limiar 0,80. |
| AUD-02 Layout visual | PASSA | 3 capturas olhadas (1440/768/390): overflowX = 0 nos três, sem sobreposição/corte/fora de card, sem `[object]`, datas pt-BR via `toLocaleString('pt-BR')`. |
| AUD-03 UX/navegação | PASSA | Jornada Tab exercida no servidor real com demo: antes 0/12 blips e 0/12 itens focáveis, depois 12/12 e 12/12; estados vazio/carregando/erro/ok presentes e anunciados (`role=alert/status`). |
| AUD-04 Acessibilidade/performance | PASSA | axe-core WCAG 2.1 AA: 0 violações, 0 graves (antes e depois); elevação de UI do repo: 251.129 bytes (orçamento 314.000), overflow 0, regressão visual 0,000%; contraste do texto secundário 7,16:1. |
| AUD-05 Front-end/console | PASSA | Console zero no servidor real (antes/depois); grep de `innerHTML`/`dangerouslySetInnerHTML` em `panel-src` e `src`: 0 ocorrências; estado vazio e demo com 12 achados exercidos. |
| AUD-06 Back-end/API/segurança | PASSA | Suíte completa: 112 testes antes, 115 depois (11 arquivos), incluindo 36 adversários (DoS por volume, rate-limit 429 na 11ª varredura/min, validação Zod, bind loopback). |
| AUD-07 Full stack/integração | PASSA | Ponta a ponta real: `GET /api/health` ok (catálogo 2026.12.07), `POST /api/demo/seed` criou varredura com 12 achados e o painel os exibiu no radar/lista/detalhe. |
| AUD-08 Arsenal/referências | PASSA | `docs/architecture.md` (monólito local Fastify+SQLite) → decisão de manter correção só no painel; baseline de segurança e matriz de camadas de testes do workspace → regressão nomeada + axe; script `scripts/elevacao-ui.mjs` do repo → orçamento/regressão visual conferidos. |
| AUD-09 Cético independente | NÃO PASSA — aguardando cético independente | Verificação por segundo agente ainda não executada nesta passada. |

## Verificação cética independente (segundo agente, 2026-12-17)

Independência: este verificador não auditou nem corrigiu este repo nas
passadas anteriores. Método: tarball do HEAD remoto `d26c74d0ae1014338578fd5bfea3d52c77d3cb62`
baixado e conferido na fonte viva ANTES da leitura deste documento —
capturas próprias desktop/tablet/mobile olhadas, console/overflow
medidos, suíte rodada, innerHTML e axe conferidos — e só depois cada
veredito acima foi confrontado com essa evidência. Folha de contato
desktop+mobile do lote olhada procurando gêmeo/arquétipo repetido.

Tentativas de refutação e desfecho:
- AUD-01/02/03: folha de contato olhada — radar circular verde por setores, sem gêmeo. O "Falha na requisição (404)" da folha NÃO se reproduz no servidor real: era artefato da captura estática sem API. Capturas próprias 1440/768/390 do servidor local: overflowX=0, console 0, estado vazio explicado ("Nenhuma ferramenta no radar ainda").
- AUD-04: axe próprio na página viva: só landmark-one-main moderate (best-practice, fora do WCAG 2.1 AA declarado); nenhum serious/critical — veredito se sustenta.
- AUD-05/06/07: innerHTML zero (grep próprio), suíte 115/115 rodada pelo cético, catálogo 2026.12.07 exibido no cabeçalho.
- AUD-08: referências conferem com docs/architecture.md e scripts do repo.

| AUD-09 | PASSA | cético independente: refutações tentadas acima, prosperadas corrigidas e re-verificadas na mesma passada; nenhum PASSA restante sem sustentação na fonte viva |
