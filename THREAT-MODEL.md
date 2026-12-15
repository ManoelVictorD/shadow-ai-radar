# Modelo de Ameaças — Shadow AI Radar

> Versão 1.0 — 2026-12-07. Método: identificar os ativos, mapear quem pode
> atacá-los e como, e desenhar um controle em cada etapa. Cada ameaça vira
> (ou já virou) um caso de teste.

## 1. O que o sistema protege (ativos)

| Ativo | Valor | Onde vive |
|---|---|---|
| Histórico de navegação do usuário | **Alto** — revela hábitos, interesses e o que foi acessado | Arquivo enviado (temporário) + contagens no SQLite |
| Banco local de varreduras | **Médio** — lista as ferramentas de IA Aplicada usadas e as decisões de governança | `data/shadow-ai-radar.db` |
| Catálogo curado de ferramentas | **Baixo** — dado público, versionado no código | `src/catalog.ts` |
| Trilha de auditoria | **Médio** — prova de consentimento e de decisões | Tabela `audit` (só de acréscimo) |
| O servidor local em si | **Médio** — porta local; se exposto, vira superfície de ataque | `127.0.0.1:3000` por padrão |

## 2. Quem pode atacar e como

| Ator | Vetor | Controle |
|---|---|---|
| Atacante na mesma rede (se o usuário expuser a porta) | Chamar a API de varredura sem consentimento real | Escuta só em `127.0.0.1` por padrão; expor na rede é decisão explícita do operador (`SHADOW_AI_RADAR_HOST=0.0.0.0`) e está documentado como risco aceito (ver §5) |
| Usuário malicioso local / script | Enviar arquivo malformado para travar ou enganar o parser | Validação de cabeçalho SQLite, limite de 10 MB, abertura somente para leitura, cópia temporária apagada ao final, limite de 50.000 linhas, tratamento de erro sem vazar detalhe |
| Site malicioso no mesmo navegador (CSRF/DNS-rebinding) | Requisição cross-origin simples ou domínio próprio resolvendo para `127.0.0.1` chamando a API sem autenticação (ler/apagar varreduras, disparar varredura de processos) | Guarda em toda rota `/api/*` (`src/local-guard.ts`, auditoria 13/12): Host só loopback (+ allowlist exata `SHADOW_AI_RADAR_ALLOWED_HOSTS`), Origin quando presente só loopback, `Sec-Fetch-Site: cross-site` rejeitado — 403 antes de qualquer rota |
| Atacante via navegador (XSS) | Injetar script no painel para roubar os achados | CSP restritiva (`default-src 'self'`, sem `unsafe-inline`), React escapa saída por padrão, relatório HTML escapa todos os campos, `X-Frame-Options: DENY` |
| Atacante via dependência comprometida | Código malicioso numa dependência npm ou Action de CI | Lockfile versionado, `npm audit` bloqueante (HIGH/CRITICAL), Trivy na imagem, Dependabot, Actions fixadas por SHA |
| Atacante via segredo vazado | Credencial commitada no repositório público | **Não há segredo no projeto** — nenhuma credencial existe no código, nas variáveis ou na imagem Docker; Gitleaks no CI + secret scanning + push protection |
| Atacante por negação de serviço | Rajada de varreduras ou payload gigante | Rate limiting (100 req/min global, 10 varreduras/min), limite de payload (1 MB JSON / 10 MB arquivo), timeout de 10 s nos processos e 30 s de conexão |
| Operador descuidado | Varrer a máquina de outra pessoa sem consentimento | Consentimento explícito é pré-requisito técnico (400 sem ele) e registrado na auditoria com data/hora; o README explica o uso legítimo |

## 3. Mapa OWASP Top 10:2025 (web) + API Top 10:2023

| Categoria OWASP | Aplicação neste projeto | Status |
|---|---|---|
| A01 Controle de Acesso Quebrado | Sem autenticação por desenho (ferramenta local, localhost). O controle é o binding em `127.0.0.1` + consentimento por varredura. | Aceito por desenho (§5) |
| A02 Configuração Insegura | Headers via Helmet (CSP, HSTS, DENY, nosniff), Docker não-root, `read_only` no compose | Mitigado |
| A03 Cadeia de Suprimentos | Lockfile, audit bloqueante, Trivy, Dependabot, Actions por SHA, SBOM via Trivy no CI | Mitigado |
| A04 Falhas Criptográficas | Sem dado sensível em repouso além do banco local; sem transmissão externa (nada sai da máquina) | N/A por desenho |
| A05 Injeção | SQL só parametrizado (better-sqlite3 prepared statements); processos via `execFile` sem shell; relatório HTML com escape | Mitigado |
| A06 Design Inseguro | Consentimento como pré-requisito, minimização de dados, arquivo temporário apagado, rate limiting | Mitigado |
| A07 Falhas de Autenticação | Sem autenticação por desenho (local). Não há sessão, senha ou token. | Aceito por desenho (§5) |
| A08 Integridade de Software/Dados | Lockfile + CI verde no main + branch protection (a ativar no repo) | Mitigado |
| A09 Log e Alerta | Logs sem dado sensível (só contagens e domínios de ferramentas); auditoria só de acréscimo | Mitigado |
| A10 Condições Excepcionais (novo) | Falha fechada: arquivo inválido → 422; sem consentimento → 400; erro interno → 500 genérico; nunca falha aberta (sem consentimento, não varre) | Mitigado |
| API1:2023 Objeto sem autorização | IDs de varredura/achado são numéricos sequenciais, mas os dados são locais e sem multi-tenant — não há "dado de outro usuário" | N/A por desenho |
| API8:2023 Falta de rate limiting | Rate limiting global + por rota de varredura | Mitigado |

## 4. Teste adversário (antes do release v1.0)

Desde 2026-12-07 o teste adversário é uma **suíte automatizada** em
`tests/adversarial.test.ts` (36 vetores, executada pelo `npm test`) e
documentada em `docs/adversarial-test.md`. Os vetores abaixo foram tentados
manualmente contra o servidor local antes da publicação, todos antes do
primeiro push público; a suíte automatizada cobre os mesmos ataques e
mais (typosquatting, prompt injection no conteúdo varrido, arquivo gigante,
rajada de varreduras, XSS no relatório, traversal no nome do arquivo).

| Vetor | Resultado |
|---|---|
| Varredura sem consentimento (`consent: false` / ausente) | Bloqueado (400 `CONSENTIMENTO_AUSENTE`) |
| Arquivo não-SQLite como histórico | Bloqueado (422, mensagem genérica) |
| SQLite válido sem tabela de histórico | Bloqueado (422, mensagem genérica) |
| Arquivo maior que 10 MB | Bloqueado (422/413) |
| JSON inválido no body | 400 genérico, sem stack trace |
| ID de varredura inexistente | 404 genérico, sem caminho interno |
| Decisão inválida no PATCH | 400 (Zod) |
| Payload com `<script>` no nome da ferramenta (relatório HTML) | Escapado (`&lt;script&gt;`) |
| Rajada de requisições | Rate limiting (429 após o limite) |
| URL completa no histórico com dado sensível no caminho | Nunca persistida nem devolvida (só domínio + contagem) |

**Falha encontrada pelo teste adversário de 2026-12-07 e corrigida:**
o rate limiting (vetor 9 da tabela) **não era aplicado** — o plugin estava
registrado, mas o `await` que faltava no registro fazia o hook `onRoute`
não alcançar as rotas, e qualquer rajada recebia 201. Corrigido em
`src/server.ts` (`await fastify.register(rateLimit, ...)` antes das rotas)
e coberto pelo vetor 36 da suíte (`tests/adversarial.test.ts`). Detalhes
em `docs/adversarial-test.md`.

## 5. Riscos aceitos (com justificativa, gatilho e prazo)

| # | Risco aceito | Justificativa | Gatilho de revisita | Prazo |
|---|---|---|---|---|
| R1 | Sem autenticação (ferramenta local) | O radar é uma ferramenta de uso local, sem multi-usuário e sem dado de terceiros. A proteção é o binding em localhost. | Se surgir modo multi-usuário ou exposição em rede por padrão | Antes de qualquer release com esse modo |
| R2 | Domínio amplo em ferramentas embutidas (Notion, Canva, Adobe) pode superestimar o uso | Não há como distinguir, pelo domínio, o uso da IA Aplicada embutida do uso do produto. A limitação está documentada no README e no relatório. | Quando houver fonte de detecção mais precisa (ex.: extensão de navegador) | Próximo ciclo de catálogo |
| R3 | Catálogo curado pode ficar desatualizado (ferramenta nova não detectada) | O catálogo é versionado e a limitação é declarada. A atualização é manual até haver o script de atualização (roadmap). | Novo release do catálogo | Revisão mensal |
| R4 | Histórico de navegação apagado ou em outro perfil não é varrido | Limite da fonte de dados local; declarado como "limite honesto". | N/A (limite da fonte) | — |
| R5 | Alertas do Scorecard BranchProtection e CodeReview (exigem revisão de PR) permanecem abertos | O critério do Scorecard é mais rígido que a baseline A15 do programa, que pede só status checks obrigatórios — e a proteção da branch `main` **tem** os 5 status checks ativos (verificado via API em 2026-12-07: `lint + typecheck + testes + build`, `npm audit`, `build da imagem + Trivy`, `Gitleaks`, `Semgrep + SARIF`, com `strict: true`). Exigir revisão de PR quebraria o fluxo de push via API do programa (não há revisor humano em cada push automatizado). A decisão é consciente: os alertas do Scorecard sobre esses dois checks são aceitos, não são falha da baseline. | Se o fluxo de publicação passar a usar PRs com revisor humano | Revisão quando o fluxo mudar |
| R6 | Alerta do Scorecard Maintained (repo com menos de 90 dias) | Falso positivo: o repositório foi criado em dezembro/2026 e o check exige 90 dias de histórico. Some sozinho com o tempo; não indica abandono. | Completar 90 dias de existência | Automático |

## 6. Plano de resposta a incidente

O plano detalhado está em [`INCIDENT-RESPONSE.md`](INCIDENT-RESPONSE.md)
(baseline A26): o que é um incidente neste projeto (sem back-end em nuvem),
quem age, contenção, correção, comunicação via release do GitHub e
post-mortem registrado aqui. Resumo:

1. **Quem age:** o mantenedor (Manoel Victor Duarte, victorduarterabelo@gmail.com).
2. **Conter:** sem servidor central para desligar — a contenção é avisar na release do GitHub para não usar a versão afetada, até a correção sair.
3. **Prazo:** ver `SECURITY.md` (crítica: resposta em 24 h, correção em até 72 h).
4. **Comunicar:** aviso na release do GitHub — o projeto não coleta e-mail, então a comunicação é via release.
5. **Registrar:** post-mortem curto aqui no `THREAT-MODEL.md` (nova versão) com causa, correção e teste de regressão.

## Correção — baseline v2.7 (2026-12-10, auditoria dupla)

- **A32 (Node 20 EOL → 24.24.0):** `Dockerfile` com `node:24.24.0-bookworm-slim` fixado por
  digest nos dois estágios (`sha256:115c0283…`, verificado na API do Docker Hub em 10/12/2026);
  CI (`node-version: 24.24.0`) e `engines` (`>=24.24.0` em `package.json` + lockfile). O Node 20
  está EOL e não recebe correção (release de segurança de 09/dez/2026, 17 CVEs).

## Canary token — tripwire de detecção (A49, plantada 11/12/2026)

- **URL:** https://canarytokens.com/feedback/images/lh39bje8m5pxpdcs56mpw7r69/submit.aspx (tipo URL, nunca credencial)
- **Alerta:** victorduarterabelo@gmail.com — se a URL for acessada, um alerta vai para o e-mail de monitoramento.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: backend, docker, ml.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; fuzz em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | aplicável | controles da baseline + evidência em CI (ver acima) |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | aplicável | controles da baseline + evidência em CI (ver acima) |
| 5 | XSS | N/A | superfície inexistente neste repo (web) — nunca por improbabilidade |
| 6 | SSRF | aplicável | controles da baseline + evidência em CI (ver acima) |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | aplicável | controles da baseline + evidência em CI (ver acima) |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | aplicável | controles da baseline + evidência em CI (ver acima) |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | aplicável | controles da baseline + evidência em CI (ver acima) |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | controles da baseline + evidência em CI (ver acima) |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | aplicável | controles da baseline + evidência em CI (ver acima) |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | aplicável | controles da baseline + evidência em CI (ver acima) |
| 39 | Log forjado/ausente | aplicável | controles da baseline + evidência em CI (ver acima) |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |

## Correção 15/12/2026 — exposição sem autenticação fechada

`SHADOW_AI_RADAR_HOST` fora de loopback agora é **recusado no boot** (`assertLoopbackBind`): a API não tem autenticação e a guarda de `Host` é forjável por cliente não-navegador; `SHADOW_AI_RADAR_ALLOWED_HOSTS` não é autenticação. Risco antes registrado como aceito deixa de existir por construção.
