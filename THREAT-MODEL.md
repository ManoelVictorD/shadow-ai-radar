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

Vetores tentados contra o servidor local (2026-12-07), todos antes da publicação:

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

## 5. Riscos aceitos (com justificativa, gatilho e prazo)

| # | Risco aceito | Justificativa | Gatilho de revisita | Prazo |
|---|---|---|---|---|
| R1 | Sem autenticação (ferramenta local) | O radar é uma ferramenta de uso local, sem multi-usuário e sem dado de terceiros. A proteção é o binding em localhost. | Se surgir modo multi-usuário ou exposição em rede por padrão | Antes de qualquer release com esse modo |
| R2 | Domínio amplo em ferramentas embutidas (Notion, Canva, Adobe) pode superestimar o uso | Não há como distinguir, pelo domínio, o uso da IA Aplicada embutida do uso do produto. A limitação está documentada no README e no relatório. | Quando houver fonte de detecção mais precisa (ex.: extensão de navegador) | Próximo ciclo de catálogo |
| R3 | Catálogo curado pode ficar desatualizado (ferramenta nova não detectada) | O catálogo é versionado e a limitação é declarada. A atualização é manual até haver o script de atualização (roadmap). | Novo release do catálogo | Revisão mensal |
| R4 | Histórico de navegação apagado ou em outro perfil não é varrido | Limite da fonte de dados local; declarado como "limite honesto". | N/A (limite da fonte) | — |

## 6. Plano de resposta a incidente

1. **Quem age:** o mantenedor (Manoel Victor Duarte, victorduarterabelo@gmail.com).
2. **Conter:** se uma vulnerabilidade permitir leitura do histórico alheio ou execução remota, a correção sai em até 72 h (crítica) e o release é publicado com o aviso.
3. **Prazo:** ver `SECURITY.md` (crítica: resposta em 24 h).
4. **Comunicar:** aviso na release do GitHub e, se houver dado de usuário afetado, contato direto — o projeto não coleta e-mail, então a comunicação é via release.
5. **Registrar:** post-mortem curto no `THREAT-MODEL.md` (nova versão) com causa, correção e teste de regressão.
