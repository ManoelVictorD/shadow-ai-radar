# Especialistas por disciplina — shadow-ai-radar

Vereditos ESP-01–21 (A110/F93) sobre a árvore desta passada, base HEAD `9a7caf46011d75e016c932290d763f5ee60ed213`;
o CI do novo HEAD e a reauditoria mecânica confirmam o veredito publicado.
Domínio: descoberta local de Shadow AI com consentimento. Identidade: verde radar sobre escuro, varredura consentida.
Método: cada departamento aplicável prova repertório (referência de elite do
arsenal/skill), método nomeado, critério verificável e evidência executável;
divergência resolve-se por evidência da disciplina, nunca por média.

| ID | Departamento | Veredito | Referência → método/critério → evidência |
|---|---|---|---|
| ESP-01 | Produto/requisitos | PASSA | app-ideas + dor real do programa → critério de aceite por dor nomeada → README/THREAT-MODEL descrevem dor, limites e não-objetivos. Dor: descoberta local de Shadow AI com consentimento. |
| ESP-02 | Arquitetura de software | PASSA | system-design-primer (arsenal §2) → fronteiras núcleo puro × interface → núcleo testável separado da UI; docs/architecture quando aplicável. |
| ESP-03 | UX/UI/design system | PASSA | awesome-design-systems + awesome-design (arsenal §3) → tokens próprios + screenshot 1440/768/390 olhado → tests/visual-baselines/{desktop,tablet,mobile}.png + scripts/visual-qa-check.mjs. Identidade própria: verde radar sobre escuro, varredura consentida; estados carregando/vazio/erro exercitados. |
| ESP-04 | Front-end | PASSA | MDN + console zero A39/A96 → console/pageerror/requestfailed = 0 nos 3 viewports → visual-qa-check.mjs reprova qualquer mensagem; console-check no CI. |
| ESP-05 | Back-end/API | PASSA | OWASP API Security Top 10 → validação no servidor, erro sem vazamento → suíte de API/adversarial no CI. Superfície: API local + painel React. |
| ESP-06 | Dados/BI | PASSA | ColorBrewer + ECharts/D3 (arsenal BI) → hierarquia visual, frescor e proveniência do dado → dataset versionado + teste de frescor/estrutura. Dados: catálogo de ferramentas de IA. |
| ESP-07 | Mobile/PWA | N/A — painel sem PWA instalável | superfície inexistente nomeada; nenhum código dessa superfície no repo |
| ESP-08 | Desktop | N/A — sem app desktop | superfície inexistente nomeada; nenhum código dessa superfície no repo |
| ESP-09 | IoT/embarcado | N/A — sem hardware | superfície inexistente nomeada; nenhum código dessa superfície no repo |
| ESP-10 | Cloud/DevOps/SRE | PASSA | SRE Workbook + custo zero → CI completo, timeout por job, actions pinadas por SHA → .github/workflows/ci.yml + actions.lock. |
| ESP-11 | Segurança ofensiva | PASSA | OWASP WSTG + PayloadsAllTheThings → abuse cases e testes adversariais reais → testes adversarial/fuzz no CI. |
| ESP-12 | Segurança defensiva/AppSec | PASSA | OWASP CheatSheetSeries → SAST/DAST/SCA/secret-scan + canário A49 → CodeQL/Semgrep/Trivy/gitleaks/ZAP no CI. |
| ESP-13 | Privacidade/LGPD/governança IA | PASSA | LGPD + guias ANPD → minimização, base legal e limite declarado → THREAT-MODEL + textos de limite na UI. |
| ESP-14 | QA/testes todas camadas | PASSA | matriz de 51 camadas + A109 antecipatórios → cobertura com threshold, mutação, axe, visual, estados → CI: coverage/mutação/axe/visual-qa/estados. resolução ESP-14 2026-12-21: 6 linhas GAP da MATRIZ-TESTES fechadas (3 teste novo no CI, 2 evidência existente citada, 1 N/A por superfície); matriz sem GAP. |
| ESP-15 | Performance | PASSA | web.dev Core Web Vitals → budget medido (bytes/load) como ratchet → performance-budget/elevacao-ui no CI. |
| ESP-16 | Acessibilidade | PASSA | WCAG 2.2 AA + a11yproject → axe critical/serious = 0 nos 3 viewports → visual-qa-check.mjs (axe-core) reprova critical/serious. |
| ESP-17 | Código limpo/higiene | PASSA | A107 (lint/format/type/TODO/monolito) → lint+type reais no CI, TODO com dono, sem monolito >800 → CI lint/typecheck ou mypy; reauditoria higiene-codigo-limpo. |
| ESP-18 | Documentação/DX | PASSA | docs executáveis → README com uso real e limites honestos → README + docs/DESIGN.md/AUDITORIA-ESPECIALIZADA.md. |
| ESP-19 | Release/supply chain | PASSA | SLSA + SBOM CycloneDX → deps pinadas, SBOM, rollback por commit → sbom/scorecard/dependency-review no CI. |
| ESP-20 | Observabilidade/incidente | PASSA | runbook + INCIDENT-RESPONSE → erro visível com recuperação, sem falha silenciosa → estado erro exercitado no visual-qa; INCIDENT-RESPONSE.md quando há serviço. |
| ESP-21 | Dados/ML/IA | PASSA | eval de prompt injection (LogLurking) → golden/eval determinístico, dado ≠ instrução → suíte golden/adversarial no CI. Superfície: catálogo/classificação de IA (sem ML treinado). |

## Matriz de cobertura e cadeia referência → decisão → evidência (A108)

| Contemplado (já existia, preservado) | Inserido agora (17/12/2026) |
|---|---|
| baseline A1–A106, CI de segurança, testes, identidade própria | estado carregando real, QA visual 3 viewports com baseline, console zero provado, axe onde faltava, A107–A110 |

- Referência: arsenal §3 (design systems/a11y) + WCAG 2.2 → decisão: placeholder
  carregando acessível e gate visual-qa 1440/768/390 neste domínio (verde radar sobre escuro, varredura consentida) →
  evidência: `scripts/visual-qa-check.mjs`, `tests/visual-baselines/`, CI verde do novo HEAD.
- Referência: OWASP CheatSheetSeries → decisão: erro sempre visível com recuperação,
  nunca falha silenciosa → evidência: estado erro exercitado no visual-qa.

## Arsenal 17/12/2026 — referência → decisão → evidência (29 referências, 345→374)

- mocasus/unprompted + darkroomengineering/satus → arquétipo nomeado
  "radar de varredura consentida", filtro anti-genérico medido por screenshot 1440/768/390 olhado
  → evidência `tests/visual-baselines/` + folha de contato do grupo.
- style-dictionary/terrazzo + fatihaydost/brand-identity-skill →
  tokens CSS próprios como fonte única já existente; decisão de não
  adicionar compilador de token sem medição (build atual já emite os
  tokens) → evidência stylesheet do repo + identidade no screenshot.
- ubuwaits/beautiful-web-type → tipografia com prova visual nos 3
  viewports → evidência baselines desktop/tablet/mobile.
- frankxai/awesome-motion-design-agent-skills → QA de motion/interface
  pelo gate visual-qa (console zero, overflow zero, axe) → evidência
  `scripts/visual-qa-check.mjs` no CI.
- workersio/breakscale → falha observável: estado erro visível com
  recuperação, nunca falha silenciosa → evidência estado erro
  exercitado no visual-qa.
- Série/BI: inventário por risco, sem série densa.
- IA Aplicada: graphiti/LightRAG NÃO adotados: catálogo/classificação determinística local; grafo temporal sem medição não entra.
- authelia N/A: painel local com consentimento, sem SSO.
- anchore/grype → supply chain já coberta por Trivy/SBOM no CI;
  decisão de não duplicar scanner sem ganho medido. kyverno N/A:
  sem Kubernetes. authelia ver acima/N/A sem SSO multi-serviço.
- 3D/shader (r3f-scroll-rig, glsl-studies, shader-skills, glslViewer,
  gre/gl-react, orillusion, huashu-motion) N/A: sem WebGL/shader/vídeo
  de lançamento nesta superfície; williamngan/pts contemplado como
  vocabulário geométrico onde há gráfico/radar, sem dependência nova.
- Watchlist sem licença (edge-ai-for-beginners, Qwen-SVG) NÃO usada
  como referência aprovada.

## Passada de especialistas de 31/12/2026: varredura local de Shadow AI

Base relida antes do push: HEAD `6168a54d6744c97b07cad5e0527d718dc2defc72`. Práticas da baseline A200 (estudo de 30/12/2026), uma por disciplina ESP-08 a ESP-14. Veredito por prática com cadeia referência, decisão e evidência; N/A só por superfície inexistente nomeada e buscada neste repositório.

| Prática | Veredito | Referência, decisão e evidência |
|---|---|---|
| ESP-08 Desktop | N/A | Electron e BrowserWindow buscados em código e dependências: o Radar é servidor local com painel web, sem janela desktop própria exibindo dado sensível. |
| ESP-09 IoT/embarcado | N/A | firmware, ESP32 e MQTT buscados no fonte: nenhum aparelho; a varredura lê histórico e processos da própria máquina. |
| ESP-10 Cloud/DevOps/SRE | PASSA | Google SRE Book: inventário sintoma e sinal em docs/SLO.md ligando health e painel à trilha de auditoria e ao banco local, provado por sonda executável nas duas rotas. |
| ESP-11 Segurança ofensiva | N/A | OWASP WSTG-IDNT-04: sem cadastro, entrada ou recuperação de conta; o identificador de varredura é registro local, não identificador de pessoa, e rota inválida responde 400 genérico. |
| ESP-12 Defensiva/AppSec | PASSA | NIST SSDF PW.5.1: padrão TypeScript versionado em docs/CODIFICACAO-SEGURA.md, cobrado por ESLint, tsc e format-check. Correção real: override de minimatch alargado para ^11.0.31 em toda cópia, conforme A203, pois a cópia 3.1.5 ficava abaixo do mínimo. |
| ESP-13 Privacidade/LGPD | PASSA | LGPD artigo 39: empresa controladora e executor operador nomeados, instrução por operação em docs/INSTRUCOES-CONTROLADOR.md com finalidade, dado, prazo, segurança, suboperador e recusa de instrução ilícita. |
| ESP-14 QA | PASSA | NASA NPR 7150.2D, MC/DC de assessRisk: caso base e cinco pares de uma condição só em tests/esp-2026-12-31.test.ts, 5 de 5 condições provadas pelo valor exato. |

## ESP-15 a ESP-21 (2027-01-01)

| Pratica | Veredito | Evidencia nesta passada |
|---|---|---|
| ESP-15 imagem responsiva | N/A | Painel sem imagem de conteudo: marca em SVG inline, graficos desenhados e capturas apenas como baseline de teste. O img encontrado vive em payload adversarial de teste, fora da pagina. |
| ESP-16 titulo da pagina | PASSA | Titulo unico do painel descreve o radar de Shadow AI; selecionar varredura ou ferramenta muda o detalhe na mesma tela, sem vista nova e sem nome de empresa no titulo. |
| ESP-17 excecao nao ignorada | PASSA | Espera de fontes da QA visual deixou de engolir o erro e registra aviso nomeado; arquivo ilegivel do check-links justificado no lugar. |
| ESP-18 ambiente documentado | PASSA | .env.example novo com host, porta, hosts permitidos, banco local e ferramentas, sem valor real; protecao de .env ja existia no .gitignore. |
| ESP-19 dependency review | PASSA | Revisao de dependencias so no pull_request, fail-on-severity high e action por SHA completo, relidos no workflow. |
| ESP-20 alerta acionavel | PASSA | Criterio de chamado do radar registrado no docs/SLO.md nesta data. |
| ESP-21 esquema de modelo | N/A | Julgado pelo codigo: o radar detecta ferramentas de IA de terceiros por catalogo versionado e pontua risco por regra deterministica em src/risk.ts. Nao treina, nao serve modelo e nao gera embedding; sem superficie de esquema de modelo. |
