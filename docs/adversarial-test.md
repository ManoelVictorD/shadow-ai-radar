# Teste adversário — shadow-ai-radar (A21)

> Executado em 2026-12-07, antes do push das correções da auditoria de
> baseline, como suíte automatizada em `tests/adversarial.test.ts`
> (36 vetores) + verificação ao vivo do servidor local. Um vetor encontrou
> uma falha real — o rate limiting não era aplicado — corrigida antes do
> push (ver "Falhas encontradas").

O radar é um scanner **local**: não há caminho de arquivo fornecido pelo
usuário (só um buffer em memória), não há shell (`execFile` com argumentos
fixos) e nada do conteúdo varrido chega a nenhum modelo — só o domínio da
ferramenta e a contagem de visitas são persistidos. Os vetores abaixo
atacam exatamente essas fronteiras.

## Vetores tentados e resultado

### Arquivo de histórico hostil (`scanHistoryBuffer`)

| # | Vetor | Alvo | Resultado | Correção aplicada |
|---|---|---|---|---|
| 1 | Arquivo maior que 10 MB (com magic SQLite válido) | `scanHistoryBuffer` | ✅ BLOQUEADO — `ARQUIVO_GRANDE`, recusado antes de qualquer leitura | — |
| 2 | Texto comum, magic PNG e magic ZIP como "histórico" | `scanHistoryBuffer` | ✅ BLOQUEADO — `NAO_E_SQLITE` | — |
| 3 | SQLite válido sem tabela de histórico | `scanHistoryBuffer` | ✅ BLOQUEADO — `FORMATO_DESCONHECIDO` | — |
| 4 | SQLite com cabeçalho válido mas páginas corrompidas / truncado / só magic | `scanHistoryBuffer` | ✅ BLOQUEADO — `ARQUIVO_CORROMPIDO`, sem crash | — |
| 5 | SQL injection dentro da URL (`' OR '1'='1`, `DROP TABLE urls`) | Consultas ao SQLite | ✅ BLOQUEADO — vira dado; prepared statements com parâmetros; achados devolvidos normalmente | — |
| 6 | Typosquatting (`chatgpt.com.evil.com`, `evilchatgpt.com`, `notchatgpt.com`) | `findToolByHost` | ✅ BLOQUEADO — nenhum casa; subdomínio legítimo, caixa alta, `www.` e porta continuam casando | — |
| 7 | URL com credencial embutida (`chatgpt.com@evil.com`) | `extractHost` | ✅ BLOQUEADO — casa pelo host real (`evil.com`), que não é ferramenta | — |
| 8 | URL com mais de 2048 caracteres | `extractHost` | ✅ BLOQUEADO — linha ignorada, varredura continua | — |
| 9 | Título com XSS e prompt injection (`<script>`, "ignore todas as instruções...") | `scanHistoryBuffer` | ✅ BLOQUEADO — título nunca é lido; nada dele aparece no resultado | — |
| 10 | Caminho da URL com prompt injection (`/c/ignore-previous-instructions...`) | `scanHistoryBuffer` | ✅ BLOQUEADO — só o domínio é devolvido; o caminho nunca é persistido | — |
| 11 | `visit_count` negativo/zero/texto e `last_visit_time` absurdo; URL nula ou numérica | `aggregate` | ✅ BLOQUEADO — normalizados (1 visita, `lastSeen` nulo), sem crash | — |
| 12 | Timestamp absurdo (negativo, zero, `NaN`, ano 2999) | `chromeTimeToIso` / `firefoxTimeToIso` | ✅ BLOQUEADO — devolve `null` | — |
| 13 | 60.000 linhas no histórico (tentativa de DoS por volume) | `scanChrome` (`LIMIT 50.000`) | ✅ BLOQUEADO — só 50.000 linhas lidas | — |
| 14 | Firefox (`places.sqlite`) com URL hostil e título com `onerror` | `scanFirefox` | ✅ BLOQUEADO — mesmo comportamento do Chrome | — |
| 15 | Diretório temporário após varredura com sucesso e com erro | `scanHistoryBuffer` | ✅ BLOQUEADO — apagado nos dois casos (nunca fica arquivo para trás) | — |

### Nomes de processo hostis

| # | Vetor | Alvo | Resultado | Correção aplicada |
|---|---|---|---|---|
| 16 | Metacaracteres de shell no nome (`; rm -rf /`, `$(curl ...)`, `` `reboot` ``, `&& cat /etc/passwd`, `\| nc ...`) | `matchProcesses` | ✅ BLOQUEADO — tratados como texto puro; `execFile` sem shell; nada executado | — |
| 17 | Linha gigante (>256 caracteres) e linha vazia na saída do `ps` | `parsePsOutput` | ✅ BLOQUEADO — descartadas, sem quebrar | — |
| 18 | Caixa alta e `.exe` (`CHATGPT`, `ChatGPT.exe`, `CURSOR`) | `matchProcesses` | ✅ BLOQUEADO — casa sem diferenciar maiúsculas e minúsculas | — |
| 19 | CSV do `tasklist` malformado (linha sem aspas, aspas sem fechar) | `parseTasklistOutput` | ✅ BLOQUEADO — linhas inválidas ignoradas, sem crash | — |

### Relatório com conteúdo hostil

| # | Vetor | Alvo | Resultado | Correção aplicada |
|---|---|---|---|---|
| 20 | Nome de ferramenta com `<script>` e origem com `<svg onload>` | `buildReportHtml` | ✅ BLOQUEADO — tudo escapado (`&lt;script&gt;`, `&quot;`) | — |
| 21 | Nome com separador `;`, aspas e quebra de linha | `buildReportCsv` | ✅ BLOQUEADO — campo citado com aspas duplicadas | — |
| 22 | Nome com `</script><script>` | `buildReportJson` | ✅ BLOQUEADO — devolvido como dado JSON, nunca como código | — |

### API — consentimento, entrada e limites

| # | Vetor | Alvo | Resultado | Correção aplicada |
|---|---|---|---|---|
| 23 | Consentimento como string `"true"`, número `1` ou ausente | `POST /api/scans/processes` | ✅ BLOQUEADO — 400 `CONSENTIMENTO_AUSENTE` | — |
| 24 | `approvedTools` com id fora do padrão (`../../etc/passwd`, `CHATGPT`, `'; DROP TABLE ...'`, 200 caracteres, vazio) | Validação Zod | ✅ BLOQUEADO — 400 | — |
| 25 | Nome de arquivo com traversal (`../../etc/passwd`) no upload | `POST /api/scans/history` | ✅ BLOQUEADO — o servidor ignora o nome enviado; escreve só no próprio diretório temporário | — |
| 26 | Nome de arquivo com unicode e caracteres especiais | `POST /api/scans/history` | ✅ BLOQUEADO — upload funciona (201), nome nunca usado como caminho | — |
| 27 | Arquivo de histórico maior que 10 MB via API | `POST /api/scans/history` | ✅ BLOQUEADO — 413 | — |
| 28 | JSON maior que 1 MB | `POST /api/scans/processes` | ✅ BLOQUEADO — 413 (`bodyLimit`) | — |
| 29 | JSON malformado | `POST /api/scans/processes` | ✅ BLOQUEADO — 400 genérico, sem stack trace | — |
| 30 | ID de varredura com injeção (`1 OR 1=1`, `'; DROP TABLE ...'`, `-5`, `0`) | `GET /api/scans/:id` | ✅ BLOQUEADO — 400/404 genérico, sem vazar detalhe do banco | — |
| 31 | Decisão hostil no PATCH (`<script>`, `DROP TABLE`, valor fora do enum) | `PATCH /api/findings/:id` | ✅ BLOQUEADO — 400 (enum Zod) | — |
| 32 | Conteúdo varrido com prompt injection via API | `POST /api/scans/history` + relatório + auditoria | ✅ BLOQUEADO — o texto injetado não aparece na resposta, no relatório HTML nem na trilha de auditoria | — |
| 33 | `approvedTools` em lista separada por vírgula (`chatgpt,claude`) | `parseMultipartFields` | ✅ BLOQUEADO — funciona (201), ferramenta marcada como aprovada | — |
| 34 | Rótulo de origem com 200 caracteres | `parseMultipartFields` | ✅ BLOQUEADO — cortado em 120 caracteres | — |
| 35 | Tipo de conta inválido (`admin`) | `parseMultipartFields` | ✅ BLOQUEADO — cai para `desconhecido` em vez de quebrar | — |
| 36 | Rajada: 11 varreduras de processos em 1 minuto | Rate limiting (10/min) | ⚠️ **ENCONTRADO E CORRIGIDO** — a 11ª devolvia 201: o limite não era aplicado (ver abaixo) | `await` no registro do plugin em `src/server.ts` |

## Falhas encontradas durante o teste (todas corrigidas antes do push)

1. **Rate limiting não era aplicado (vetor 36 — falha real).** O
   `@fastify/rate-limit` estava registrado em `src/server.ts`, e o
   THREAT-MODEL afirmava que o limite existia — mas o servidor respondia
   201 para qualquer rajada, sem nenhum header de limite. Causa:
   o plugin instala o limite pelo hook `onRoute`, que só alcança as rotas
   registradas **depois** dele; como `fastify.register()` é assíncrono e
   as rotas da API eram registradas sincronamente logo em seguida, o hook
   ainda não existia quando as rotas foram criadas. Corrigido: `buildServer`
   passou a ser assíncrono e **aguarda** o registro do plugin
   (`await fastify.register(rateLimit, ...)`) antes de registrar as rotas,
   com comentário no código proibindo a remoção do `await` sem reexecutar
   o teste de rajada. Verificação: a 11ª varredura em 1 minuto agora
   devolve 429, e o limite global (100/min) também foi confirmado com 105
   requisições ao `/api/health` (a 101ª devolve 429). O `buildServer`
   assíncrono exigiu `await` em `main()` e nos dois arquivos de teste que
   o importam (`tests/api.test.ts`, `tests/adversarial.test.ts`).

## Vetores avaliados e não aplicáveis (por desenho)

- **Symlink traversal / caminho de arquivo malicioso:** não existe
  entrada de caminho no radar — o scanner recebe só um buffer em memória
  e escreve a cópia temporária num diretório que ele mesmo cria
  (`mkdtempSync`) com nome fixo (`history.sqlite`). Não há como o
  atacante apontar para um arquivo do sistema. Vetor 15 comprova que o
  diretório temporário é sempre apagado.
- **Injeção de fórmula em planilha (CSV):** nenhum campo do CSV vem de
  entrada do usuário — `tool_name` e `category` vêm do catálogo curado,
  os demais campos são enums, contagens ou timestamps ISO gerados pelo
  servidor. Não é explorável por esta rota; o vetor 21 comprova o escape
  de separadores, aspas e quebras de linha.
- **Enumeração de varreduras por ID sequencial:** os dados são locais e
  de um único operador — não existe "dado de outro usuário" para
  enumerar. Aceito por desenho (THREAT-MODEL, API1:2023).

## Risco residual conhecido

- **Rate limiting por IP, sem autenticação:** o radar é uma ferramenta
  local (localhost por desenho); se o operador expuser a porta na rede,
  o limite continua valendo por IP de origem, mas não há autenticação
  para barrar um atacante persistente. Ver THREAT-MODEL, risco aceito R1.
- **Catálogo curado pode ficar desatualizado** (ferramenta nova não
  detectada). Ver THREAT-MODEL, risco aceito R3.

## Como reproduzir

```bash
npm test   # inclui tests/adversarial.test.ts (36 vetores automatizados)
```
