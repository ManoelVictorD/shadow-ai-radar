# Padrão de codificação segura: Radar de Shadow AI

Versão 1, 31/12/2026. Referência: NIST SP 800-218 (SSDF 1.1),
prática PW.5.1, padrão de codificação segura por linguagem.

## TypeScript do servidor e do painel (src/, panel-src/, tests/)

1. Toda rota em `src/routes/api.ts` valida parâmetro e corpo com
   esquema antes de tocar o banco; identificador de varredura fora
   do formato vira erro 400 curto, sem detalhe interno.
2. SQL só com parâmetro ligado em `src/db.ts`; concatenar texto de
   quem chama em consulta é proibido e reprova na revisão.
3. Arquivo de histórico enviado é dado não confiável: leitura com
   teto de tamanho, sem executar conteúdo e sem seguir caminho que
   saia da pasta de trabalho.
4. A varredura é local por desenho: nenhuma chamada de rede sai do
   servidor, e a trava de origem local em `src/local-guard.ts`
   recusa pedido de fora da máquina.
5. Registro de auditoria guarda ator, ação e detalhe resumido, nunca
   o conteúdo varrido nem credencial de funcionário.

## Ferramenta que cobra o padrão

ESLint com `eslint.config.js` roda sobre src, tests e panel-src no
CI; `tsc --noEmit` nos dois projetos TypeScript reprova tipo frouxo;
`scripts/format-check.mjs` reprova espaço no fim de linha. O teste
`tests/esp-2026-12-31.test.ts` confere a presença das peças e o
override de minimatch da A203.
