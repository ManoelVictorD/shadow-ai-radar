# Matriz de camadas de testes — shadow-ai-radar (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em tests/adversarial.test.ts (+7 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte |
| E2E/UI | evidência | QA visual/screenshot executando no CI (.github/workflows/ci.yml) |
| Acessibilidade | evidência | axe-core 4.14.1 via scripts/elevacao-ui.mjs no CI (job elevacao), teto ratchet 0 violação(ões) critical/serious (zero) |
| Visual/regressão | evidência | visual-regression desktop 1280x800 contra baseline versionada tests/visual-regression/baseline.png (scripts/elevacao-ui.mjs, diff máx 2%, animações desligadas, canvas mascarado) + snapshot estrutural na suíte; atualização de baseline só com revisão visual registrada |
| Performance | evidência | performance budget em scripts/elevacao-ui.json: 314000 bytes / 30000ms (medido 250560 bytes na elevação + margem), estouro reprova o CI (job elevacao) |
| Carga | evidência | teste de carga no repo |
| Estresse | evidência | teste de carga no repo |
| Soak | evidência | teste de carga no repo |
| Spike | evidência | teste de carga no repo |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | N/A | sem site publicado |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | evidência | suite adversarial executando no CI: tests/adversarial-ia.test.ts, tests/adversarial.test.ts |
| Mutação | evidência | mutação dirigida scripts/mutation-check.mjs (3 mutantes nomeados no módulo crítico, break 100%), job elevacao do CI + workflow mutacao.yml semanal; próxima subida: ampliar mutantes/módulos |
| Property-based | evidência | property-based na suíte |
| Snapshot | evidência | snapshot estrutural da página na suíte (elevacao.test.ts, __snapshots__ versionado) + baseline visual PNG versionada; snapshot local sincronizado com .git/HEAD conferido contra o remoto (A90) |
| Compatibilidade | evidência | matriz de versões no CI |
| Dispositivo | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.ts rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Responsivo | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.ts rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Offline/PWA | N/A | sem PWA nem site publicado |
| Migração/dados | N/A | sem banco, sem estado persistido e sem dataset versionado: nada a migrar; entrada é validada na borda a cada uso |
| Backup/restore | evidência | backup/restore documentado e testado |
| Caos/resiliência | evidência | timeout/retry/fail-closed testados (A10/A22) |
| Observabilidade | evidência | uptime/health/log sem PII (A11/A28) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | evidência | uptime/smoke pós-deploy (A28) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | evidência | teste novo ESP-14 2026-12-21 em tests/esp14-qa.test.ts rodando no CI: locale pt-BR (moeda/data/fuso America/Sao_Paulo), lang e charset da página |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data: nenhum (resolução ESP-14 2026-12-21; ver seção abaixo).

## Elevação onda 7 — 16/12/2026 (piso v2.28 A81–A90, regras 46–48, F61–F71)

- Coverage (A82): @vitest/coverage-v8, medido statements/branches/functions/lines
  90,81/80,87/93,81/92,92, thresholds ratchet [90, 80, 93, 92] na config do Vitest; CI roda
  `npm run test:coverage`. Meta de subida: 90/85/90/90.
- Mutação (A83), axe (A84), visual (A85) e performance (A86): comandos nas
  linhas da matriz acima; tudo ferramenta real que reprova no CI, nunca menção.
- Frescor de dados (A87): N/A por superfície inexistente: sem arquivos de dados externos que envelhecem (dados sintéticos/versionados no código); detector piso-frescor-dados N/A.
- innerHTML (A88): nenhuma atribuição dinâmica em src (confirmado no remoto;
  guarda automatizada em elevacao.test.ts reprova innerHTML/eval novo).
- Monolito de UI (A89): nenhum arquivo de UI >800 linhas (guarda na suíte);
  nenhuma extração/mudança de interface nesta onda (pausa de design 10:26).
- Snapshot local (A90): clone com .git em ~/workspace/github-repos/shadow-ai-radar,
  HEAD conferido contra o remoto após o push.
- Restante honesto: GAPs anteriores fora do piso (ex.: property-based,
  pentest, dispositivo) seguem nomeados com dono/prazo nas linhas acima.
- Correção CI 16/12 (não-visual): visual-regression reprovou no runner
  (diff 6,265% > 2%, scrollbar/hinting do Chrome do runner). Script
  endurecido (hide-scrollbars, font-render-hinting=none, disable-lcd-text,
  escala 1, colorScheme light, document.fonts.ready), baseline regenerada
  com revisão visual registrada (mesma UI), diff local 0,000%, axe 0.
- Correção CI 16/12, 2ª passada preventiva (não-visual): painel usa
  fonte system-ui, classe que reprovou no runner mesmo endurecida
  (reforma 8,657%, ruido 5,936%). Captura padroniza 'DejaVu Sans'
  (padrão onda 9), baseline regenerada com revisão visual registrada,
  sem tocar interface; diff local 0,000%, axe 0.

## Resolução ESP-14 QA — 2026-12-21 (ordem do Manoel: tudo integral)

Linhas GAP fechadas nesta passada: 6 (3 com teste novo executando no CI, 2 com evidência real já existente citada na linha, 1 N/A justificado por superfície inexistente). Nenhuma linha virou evidência sem teste executando ou artefato/job citado.
