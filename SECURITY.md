# Política de Segurança — Shadow AI Radar

## O que este projeto faz com os seus dados

**Nada sai da sua máquina.** O Shadow AI Radar é uma ferramenta local:

- A varredura lê apenas o arquivo de histórico que **você** envia (ou a lista de processos) e cruza com um catálogo curado embutido no código.
- O banco SQLite fica em `data/shadow-ai-radar.db`, na sua máquina.
- Não há conta, não há servidor externo, não há telemetria, não há chamada de rede para fora — nem para checar atualização.
- O que é guardado: **domínio da ferramenta + contagem de visitas + risco + decisão**. Nunca: URL completa, título de página, conteúdo de mensagem, documento, nome de usuário ou qualquer dado pessoal.
- O arquivo de histórico enviado é copiado para um diretório temporário, aberto somente para leitura e **apagado ao final** da varredura.

## Como reportar uma vulnerabilidade

**Não abra uma issue pública com o detalhe da vulnerabilidade.**

Envie um e-mail para **victorduarterabelo@gmail.com** com o assunto `[shadow-ai-radar] Vulnerabilidade` e:

1. O que você encontrou e onde (arquivo/linha, se souber);
2. Como reproduzir (passos mínimos);
3. O impacto que você avalia (o que um atacante conseguiria fazer).

**Prazos de resposta:**

| Severidade | Primeira resposta | Correção (meta) |
|---|---|---|
| Crítica (execução remota, vazamento de dado) | até 24 h | até 72 h |
| Alta | até 48 h | até 7 dias |
| Média / Baixa | até 7 dias | próximo release |

Vulnerabilidades confirmadas são corrigidas, testadas (teste de regressão no repositório) e divulgadas no CHANGELOG da release — sem expor quem reportou, salvo se você pedir o crédito.

## O que já está protegido (resumo)

- Consentimento explícito obrigatório para varrer (registrado em auditoria).
- Validação de entrada com Zod em todos os endpoints; arquivo de histórico validado e limitado a 10 MB.
- Comandos de sistema sem shell (`execFile`, argumentos fixos, timeout).
- Headers de segurança (CSP restritiva, HSTS, `X-Frame-Options: DENY`, `nosniff`).
- Rate limiting e limite de payload; erros genéricos sem vazar detalhe interno.
- CI com Gitleaks, Semgrep (SARIF), Trivy, `npm audit` e Dependabot.
- Container não-root, sem segredo na imagem.

O modelo de ameaças completo está em [`THREAT-MODEL.md`](THREAT-MODEL.md).
