# SLO e recuperação — Radar de Shadow AI

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Caixa-preta combinada à caixa-branca: 31/12/2026 (ESP-10)

Inventário na leitura do capítulo Monitoring Distributed Systems do
Google SRE Book. Sintoma de fora: painel sem abrir, `/api/health`
sem resposta ou varredura que não termina para quem opera. Causa por
dentro: trilha de auditoria em `/api/audit` com ator, ação e
detalhe, registro do servidor e estado do banco local das
varreduras. Chamado imediato só para sintoma ativo: health fora do
ar durante uma varredura autorizada ou relatório que não sai.
Detalhe interno sem sintoma, como ferramenta nova no catálogo sem
uso, fica em painel e registro, sem chamado. Prova executável:
`tests/esp-2026-12-31.test.ts` sonda health e auditoria na mesma
instância.

## Quando chamar uma pessoa (ESP-20, 2027-01-01)

Pessoa e chamada quando a varredura autorizada nao termina ou o painel nao abre durante o trabalho, ha o que fazer de imediato (reiniciar o servico local, liberar o banco travado ou repetir a coleta) e quem opera esta sem o relatorio de risco. Ferramenta nova no catalogo, achado isolado e ruido de processo sem uso viram painel e registro, nunca chamado.
