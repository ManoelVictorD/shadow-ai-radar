# Arquitetura — Shadow AI Radar

## Visão geral

Monólito modular local: um servidor Fastify + SQLite serve a API e o painel
React (build estático). Nenhum componente externo, nenhuma chamada de rede
para fora. O usuário abre `http://127.0.0.1:3000` e tudo acontece na máquina.

```
┌─────────────────────────────────────────────────────────┐
│  Painel React (Vite → dist/panel, servido pelo Fastify) │
│  Radar SVG · lista · detalhe · varredura · relatórios   │
└───────────────────────┬─────────────────────────────────┘
                        │ fetch (mesma origem)
┌───────────────────────┴─────────────────────────────────┐
│  Fastify (src/server.ts)                                │
│  Helmet (CSP/HSTS/DENY) · rate-limit · multipart 10 MB  │
│  Rotas (src/routes/api.ts) — Zod em toda entrada        │
├───────────────────────┬─────────────────────────────────┤
│  Núcleo (puro, testável)                                │
│  catalog.ts (31 ferramentas) · risk.ts (pontuação)      │
│  scanners/history.ts · scanners/processes.ts            │
│  report.ts (JSON/CSV/HTML) · demo.ts (dados fictícios)  │
├───────────────────────┴─────────────────────────────────┤
│  SQLite local (better-sqlite3) — scans · findings ·     │
│  audit (só de acréscimo). WAL. Nada sai da máquina.     │
└─────────────────────────────────────────────────────────┘
```

## Decisões (ADRs)

### ADR-1 — Monólito local, sem nuvem
**Contexto:** o produto é uma varredura de privacidade — o dado (histórico)
é o mais sensível que existe na máquina.
**Decisão:** um único processo Node, SQLite embutido, sem backend remoto.
**Consequência:** zero custo, zero telemetria, instalação em 1 comando.
Custo: sem sincronização entre máquinas (fica para o roadmap, sempre local).

### ADR-2 — Detecção por domínio + processo, não por conteúdo
**Contexto:** detectar "uso de IA Aplicada" sem ler o conteúdo do usuário.
**Decisão:** cruzar host do histórico com o catálogo curado (domínio exato
ou subdomínio) e nome de processo com a lista de apps desktop.
**Consequência:** detecção honesta e explicável — mas com falsos positivos
em ferramentas embutidas (Notion AI, Canva) e falsos negativos fora do
catálogo. Ambos documentados no README ("Limites honestos").
**Contraponto rejeitado:** ler títulos de páginas ou URLs completas daria
mais precisão — e destruiria a privacidade que é o argumento do produto.

### ADR-3 — Domínios amplos removidos do catálogo
**Contexto:** `github.com`, `office.com` e `openai.com` casavam com qualquer
visita ao produto, não à IA Aplicada.
**Decisão:** o catálogo só inclui domínios específicos da ferramenta de IA Aplicada
(ex.: `platform.openai.com`, `copilot.microsoft.com`). GitHub Copilot é
detectado só pelo processo desktop.
**Consequência:** menos achados, mas cada achado é defensável. Teste de
regressão em `tests/catalog.test.ts`.

### ADR-4 — Risco como soma explicável
**Contexto:** o DPO precisa entender (e contestar) a classificação.
**Decisão:** pontuação 0–100 com lista de motivos em texto claro
(`risk.ts`), sem modelo de ML e sem peso escondido.
**Consequência:** auditável por qualquer pessoa; a decisão humana
(aprovar/treinar/monitorar/bloquear) fica registrada por cima da recomendação.

### ADR-5 — Consentimento como pré-requisito técnico
**Contexto:** varrer o histórico de alguém sem consentimento é o próprio
problema que o produto combate.
**Decisão:** `consent: true` obrigatório no corpo da varredura; sem ele, 400.
O consentimento é registrado na auditoria com data/hora.
**Consequência:** a API não tem caminho de varredura sem consentimento.

### ADR-6 — Painel React com Vite, sem dependência externa
**Contexto:** o painel precisa ser imersivo (radar animado) e funcionar offline.
**Decisão:** React 19 + Vite, build autocontido em `dist/panel`, servido
pelo Fastify. Sem CDN, sem fonte externa, sem imagem externa — SVG puro.
**Consequência:** a CSP pode ser restritiva (`default-src 'self'`) e o
painel funciona sem internet.

### ADR-7 — better-sqlite3 (síncrono) em vez de driver assíncrono
**Contexto:** o volume é pequeno (uma varredura por vez, uso local).
**Decisão:** `better-sqlite3` com prepared statements, WAL e foreign keys.
**Consequência:** código simples e transacional; sem pool, sem migração
complexa. Se o volume crescer (multi-máquina), reavaliar.

## Modelo de dados

```sql
scans(id, created_at, kind, source_label, consent_at,
      total_urls, matched_urls, status)
findings(id, scan_id → scans, tool_id, tool_name, category,
         occurrences, last_seen, risk_score, risk_level,
         recommendation, account_type, approved,
         decision, decision_at, source, reasons_json)
audit(id, created_at, actor, action, detail)   -- só de acréscimo
```

- `findings` tem `UNIQUE(scan_id, tool_id, source)` — a mesma ferramenta
  não aparece duas vezes na mesma varredura.
- `reasons_json` guarda os motivos da pontuação, para o relatório explicar
  o risco sem recalcular.
- Nenhuma coluna guarda URL, título ou dado pessoal.

## Fluxos

### Varredura de histórico
1. Painel envia `multipart/form-data`: arquivo + `consent=true` + contexto
   (tipo de conta, ferramentas aprovadas).
2. API valida o consentimento (Zod) e o arquivo (tamanho, cabeçalho SQLite).
3. `scanHistoryBuffer` copia para temp, abre somente para leitura, lê
   `urls` (Chrome/Edge) ou `moz_places` (Firefox), cruza hosts com o
   catálogo, agrega por ferramenta (domínio + contagem + última visita).
4. Temp apagado. Achados persistidos com risco calculado. Auditoria registra.
5. Resposta: varredura + resumo + achados (sem nenhuma URL).

### Varredura de processos
1. `execFile('ps', ['-eo', 'comm='])` (Linux/macOS) ou `tasklist` (Windows),
   sem shell, timeout 10 s.
2. Nomes cruzados com `desktopProcesses` do catálogo; resto igual ao fluxo
   de histórico.

### Decisão de governança
`PATCH /api/findings/:id` com `decision` (+ `accountType`/`approved`
opcionais) recalcula o risco e registra na auditoria. A decisão humana
não apaga a recomendação — as duas ficam visíveis.

## Testes

Vitest, 60 testes: catálogo (unicidade, casamento de host, domínios amplos
rejeitados), risco (matriz de cenários), histórico (Chrome/Firefox sintéticos,
rejeições, privacidade — nenhuma URL no resultado), processos (parsers +
ao vivo), relatórios (JSON/CSV/HTML, escape) e API (consentimento, erros
genéricos, headers, relatórios, exclusão).

## Segurança (resumo)

Ver `THREAT-MODEL.md` e `SECURITY.md`. Pontos centrais: consentimento
obrigatório, minimização de dados, validação Zod, SQL parametrizado,
`execFile` sem shell, CSP restritiva, rate limiting, erros genéricos,
CI com Gitleaks/Semgrep/Trivy/audit, Actions por SHA, Dependabot.
