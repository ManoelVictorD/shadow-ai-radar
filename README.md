# Radar de Shadow AI

> **Descubra quais ferramentas de IA Aplicada sua empresa usa — sem sair da máquina.**

Em 2026, **43% dos incidentes envolvendo IA Aplicada vieram de ferramentas sem supervisão** (IBM/Ponemon, *Cost of a Data Breach 2026*) — e a empresa nem sabe quais ferramentas os funcionários estão usando. O funcionário cola o contrato no chatbot gratuito, a planilha de clientes no resumidor de PDF, a reunião inteira no transcritor automático. Nada disso passa pela TI. Isso é **Shadow AI** — e ver o problema é o primeiro passo para governar.

O **Shadow AI Radar** é uma varredura **100% local, com consentimento explícito**, que lista as ferramentas de IA Aplicada em uso e classifica o risco de cada uma — tudo na máquina, sem enviar dado para servidor nenhum.

![Radar](https://img.shields.io/badge/radar-Shadow%20AI-84CC16)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-84CC16)
![Node](https://img.shields.io/badge/node-%3E%3D20-84CC16)

## A dor (validada — as 6 perguntas)

| Pergunta | Resposta |
|---|---|
| **Quem paga?** | Dono de PME (10–200 funcionários) e DPO/encarregado LGPD. |
| **Qual dor?** | "Não sei quais ferramentas de IA Aplicada meus funcionários usam — nem onde nossos dados estão indo parar." |
| **O que ele usa hoje?** | Nada — ou uma planilha de inventário que ninguém atualiza, ou a descoberta depois do incidente. |
| **Quanto vale resolver?** | Um incidente de Shadow AI é o achado mais rápido do diagnóstico de governança de IA Aplicada: é a prova visível do risco, em minutos. |
| **Como ele descobre o produto?** | Diagnóstico de governança, conteúdo de autoridade em IA Aplicada/LGPD/Cybersecurity e o próprio GitHub. |
| **Menor entregável que prova o valor?** | O radar com a demonstração: em 1 comando, a empresa vê 12 ferramentas classificadas por risco. |

## Como funciona

1. **Você autoriza** — a varredura só roda com consentimento explícito (checkbox no painel, registrado na trilha de auditoria).
2. **Você aponta a fonte** — o arquivo de histórico do navegador (Chrome/Edge: `History`; Firefox: `places.sqlite`, com o navegador fechado) e/ou a lista de processos em execução.
3. **O radar cruza com o catálogo curado** — 31 ferramentas de IA Aplicada conhecidas (ChatGPT, Claude, Gemini, Copilot, Midjourney, DeepSeek, Otter.ai, ChatPDF…), cada uma com política de dados, retenção e risco-base documentados.
4. **O risco é classificado e explicado** — pontuação 0–100 com os motivos em texto claro: conta pessoal ou corporativa, plano gratuito que treina com o dado, tipo de dado enviado, frequência de uso, aprovação formal da empresa.
5. **Você decide** — aprovar, treinar, monitorar ou bloquear cada ferramenta. A decisão fica registrada na auditoria.
6. **Você exporta o relatório** — JSON, CSV ou HTML imprimível, para levar à reunião de governança.

### O que a varredura lê — e o que NÃO lê

| Lê | NÃO lê (nunca) |
|---|---|
| Domínio visitado (ex.: `chatgpt.com`) | URL completa, caminho ou parâmetro |
| Contagem de visitas por ferramenta | Título da página ou termo de busca |
| Última visita | Conteúdo de mensagem, documento ou e-mail |
| Nome do processo em execução | Nome de usuário, arquivo local ou dado pessoal |

O arquivo de histórico é copiado para um diretório temporário, aberto **somente para leitura** e **apagado ao final** — mesmo em caso de erro. O banco local guarda só domínio + contagem + risco.

## Demonstração (sem varrer a máquina real)

O painel tem o botão **"Carregar demonstração"**: uma empresa fictícia com 12 ferramentas (6 em risco crítico, 2 em risco alto, risco médio 63) — para testar o radar, o detalhe, as decisões e os relatórios sem tocar no seu histórico.

```bash
npm install
npm run build
npm start
# Abra http://127.0.0.1:3000 → "Carregar demonstração"
```

## Como rodar

### Pré-requisitos

- Node.js 20+ e npm
- Docker (opcional, para rodar em container)

### Local

```bash
npm install
npm run build
npm start
```

Abra **http://127.0.0.1:3000**. O servidor escuta só em localhost por padrão.

| Variável de ambiente | Padrão | Para quê |
|---|---|---|
| `SHADOW_AI_RADAR_HOST` | `127.0.0.1` | Endereço de escuta — **só loopback**; valor fora de loopback é recusado no boot (a API não tem autenticação e `ALLOWED_HOSTS` não é autenticação) |
| `SHADOW_AI_RADAR_PORT` | `3000` | Porta |
| `SHADOW_AI_RADAR_DB` | `data/shadow-ai-radar.db` | Caminho do SQLite local |
| `SHADOW_AI_RADAR_ALLOWED_HOSTS` | *(vazio)* | Nomes exatos (separados por vírgula) aceitos além de loopback na guarda anti-CSRF/DNS-rebinding da API — só para quem expõe na rede conscientemente e acessa por nome próprio |

### Docker

```bash
docker compose up --build
# http://127.0.0.1:3000
```

### Desenvolvimento

```bash
npm run dev        # servidor com reload (tsx watch)
npm test           # Vitest (60 testes)
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
```

## O radar (interface)

- **Mostrador circular**: as ferramentas são pontos no radar — o **centro é o risco crítico**, a **borda é o risco baixo**. Cada categoria (chat, código, imagem, áudio, reunião, produtividade, escrita, vídeo, dados) ocupa um setor do círculo. A linha de varredura gira sem parar; pontos críticos e altos pulsam.
- **Lista detalhada**: ferramentas ordenadas por risco, com contagem de ocorrências, tipo de conta e decisão registrada.
- **Detalhe**: fornecedor, o que a ferramenta recebe, política de retenção e treino, os motivos do risco — e os botões de decisão (aprovar / treinar / monitorar / bloquear).
- **Relatórios**: JSON, CSV e HTML imprimível por varredura.
- **Varreduras anteriores**: abrir, comparar e apagar.

Identidade visual própria: verde-floresta `#052E16`, lima `#84CC16`, off-white `#FAFAF9` — tela de radar, varredura. Nada de visual genérico "cara de IA".

## API

| Método | Rota | Para quê |
|---|---|---|
| `GET` | `/api/health` | Saúde do servidor + versão do catálogo |
| `GET` | `/api/catalog` | Catálogo curado de ferramentas |
| `POST` | `/api/scans/history` | Varredura de histórico (multipart, exige `consent=true`) |
| `POST` | `/api/scans/processes` | Varredura de processos (exige `consent=true`) |
| `POST` | `/api/demo/seed` | Cria a varredura de demonstração (dados fictícios) |
| `GET` | `/api/scans` | Lista as varreduras |
| `GET` | `/api/scans/:id` | Varredura + achados + resumo de risco |
| `DELETE` | `/api/scans/:id` | Apaga a varredura |
| `PATCH` | `/api/findings/:id` | Registra decisão (`aprovar` \| `treinar` \| `monitorar` \| `bloquear`) |
| `GET` | `/api/scans/:id/report?format=json\|csv\|html` | Relatório exportável |
| `GET` | `/api/audit` | Trilha de auditoria (só de acréscimo) |

Sem consentimento explícito, as varreduras respondem `400` com o código `CONSENTIMENTO_AUSENTE`. Erros nunca vazam detalhe interno — só mensagem genérica + código estável + ID da requisição.

## Limites honestos — o que o radar NÃO faz

- **Não vê celular nem outro computador.** A varredura lê o histórico e os processos **desta máquina**.
- **Não vê navegação anônima.** Janela anônima/privada não grava histórico.
- **Não detecta ferramenta fora do catálogo.** O catálogo tem as ferramentas mais conhecidas (versão `2026.12.07`). Uma ferramenta nova ou obscura passa batida — o catálogo precisa ser atualizado (`src/catalog.ts`).
- **Não lê conteúdo.** O radar não sabe *o que* foi colado na ferramenta — só que ela foi acessada, quantas vezes e quando. O risco é estimado pela política do fornecedor, não pelo conteúdo real.
- **Não distingue uso da ferramenta embutida.** Para ferramentas dentro de um produto maior (Notion AI dentro do Notion, Canva Magic dentro do Canva, Firefly dentro da Adobe), a visita ao domínio indica *possível* uso, não prova. E o GitHub Copilot não tem domínio próprio: é detectado pelo processo desktop, não pelo histórico — visitar `github.com` sozinho **não** conta como uso do Copilot (o domínio foi removido do catálogo de propósito).
- **Não prova ausência de uso.** Zero achado significa "nada encontrado nas fontes varridas", não "ninguém usa IA Aplicada aqui".
- **Não bloqueia nada sozinho.** A recomendação é um parecer; bloquear, monitorar ou aprovar é decisão humana — do dono da empresa ou do DPO.

## Segurança

- **Consentimento explícito obrigatório** para qualquer varredura real, registrado na auditoria.
- **Tudo local**: SQLite na máquina, nenhuma chamada externa, nenhuma telemetria.
- **Minimização de dados**: só domínio + contagem. Nenhuma URL, título, conteúdo ou dado pessoal é guardado ou logado.
- **Validação de entrada** (Zod) em todos os pontos de entrada; arquivo de histórico validado (cabeçalho SQLite, até 10 MB) e aberto somente para leitura.
- **Processos via `execFile` sem shell**, argumentos fixos, timeout de 10 s.
- **Headers de segurança** (CSP restritiva sem recurso externo, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, COOP/CORP), rate limiting (100 req/min global; 10 varreduras/min), limite de payload (1 MB JSON / 10 MB arquivo), timeout de conexão de 30 s.
- **CI bloqueante**: lint + typecheck + testes + build, `npm audit` (HIGH/CRITICAL), Trivy na imagem Docker, Gitleaks (histórico completo), Semgrep (SAST, ERROR bloqueia, SARIF no code scanning), Dependabot, Actions fixadas por SHA.
- **Sem segredos no código** — o projeto não tem nenhuma credencial: nem no código, nem em variável de ambiente.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/feedback/images/lh39bje8m5pxpdcs56mpw7r69/submit.aspx — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.


Ver [`SECURITY.md`](SECURITY.md) (como reportar vulnerabilidade), [`THREAT-MODEL.md`](THREAT-MODEL.md) (modelo de ameaças, OWASP Top 10:2025) e [`docs/architecture.md`](docs/architecture.md) (decisões de arquitetura).

## Stack

Node 20+ · TypeScript · Fastify · SQLite (`better-sqlite3`) · Zod · React 19 + Vite (painel) · Vitest · Docker · GitHub Actions.

## Roadmap

- [ ] Atualização do catálogo a partir de fontes públicas (script de atualização versionado)
- [ ] Varredura de extensões de navegador com IA (a próxima fronteira do Shadow AI)
- [ ] Importação de inventário aprovado em CSV (a lista de ferramentas aprovadas hoje é manual)
- [ ] Comparação entre varreduras (evolução do risco ao longo do tempo)
- [ ] Modo multi-máquina: agregar varreduras de várias estações num relatório único (sempre local, sem nuvem)

## Licença

MIT — ver [`LICENSE`](LICENSE). Autor: Manoel Victor Duarte.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
