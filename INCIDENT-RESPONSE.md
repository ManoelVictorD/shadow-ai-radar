# Plano de Resposta a Incidente — Shadow AI Radar

> Versão 1.0 — 2026-12-07. Este é o plano detalhado (baseline A26). O resumo
> de prazos também está em `SECURITY.md`; o modelo de ameaças está em
> `THREAT-MODEL.md`.

## 1. O que é um incidente aqui

O Shadow AI Radar é uma **ferramenta local, sem back-end em nuvem**: não há
servidor central para desligar, não há base de usuários, não há credencial
para revogar e nenhum dado sai da máquina de quem usa. Um incidente, aqui,
é uma vulnerabilidade ou um comportamento que quebra uma promessa de
segurança do projeto — por exemplo:

| Severidade | Exemplos neste projeto |
|---|---|
| **Crítica** | Execução remota de código; leitura do histórico de outra pessoa; vazamento do conteúdo do histórico (URL, título) para fora da máquina ou para o relatório |
| **Alta** | Bypass do consentimento (varrer sem `consent: true`); XSS no painel que rouba os achados; bypass do rate limiting; arquivo malicioso que trava ou derruba o servidor |
| **Média** | Erro que vaza caminho interno ou detalhe do banco; dependência com vulnerabilidade HIGH sem correção disponível; relatório que inclui dado além do domínio + contagem |
| **Baixa** | Header de segurança ausente; mensagem de erro confusa; documentação de segurança desatualizada |

## 2. Quem age

- **Responsável:** o mantenedor, Manoel Victor Duarte
  (victorduarterabelo@gmail.com).
- **Canal de reporte:** e-mail para esse endereço com o assunto
  `[shadow-ai-radar] Vulnerabilidade` — **nunca** issue pública com o
  detalhe (ver `SECURITY.md`). Não há equipe de plantão: o projeto tem um
  único mantenedor.
- **Prazos de resposta** (iguais aos da `SECURITY.md`):

| Severidade | Primeira resposta | Correção (meta) |
|---|---|---|
| Crítica (execução remota, vazamento de dado) | até 24 h | até 72 h |
| Alta | até 48 h | até 7 dias |
| Média / Baixa | até 7 dias | próximo release |

## 3. Passo a passo

### 3.1. Receber e classificar (primeira resposta)

1. Confirmar o recebimento ao reportante (sem pedir que ele exponha o
   detalhe em canal público).
2. Reproduzir com o mínimo de passos, em ambiente isolado, sem usar dado
   real de ninguém.
3. Classificar pela tabela da seção 1 e registrar a severidade — ela
   define o prazo da seção 2.

### 3.2. Conter

Não há servidor central para desligar, então a contenção é **orientar quem
usa a não usar a versão afetada**:

1. Se a falha permite vazamento do histórico ou execução de código,
   publicar imediatamente um aviso na release do GitHub e no `README.md`
   informando a versão afetada e a orientação (não rodar a varredura de
   histórico até a correção; ou não expor a porta na rede, conforme o
   caso).
2. Se a falha está numa dependência, verificar se há versão corrigida;
   se não houver, avaliar remover ou isolar o uso dela.
3. **Não existe segredo para trocar:** o projeto não tem credencial,
   token ou chave em código, variável ou imagem Docker. Se um dia passar
   a ter, a rotação entra como passo obrigatório de contenção.

### 3.3. Corrigir

1. Corrigir no código, com teste de regressão que reproduz o ataque
   (a suíte adversária em `tests/adversarial.test.ts` é o lugar natural
   para vetores novos — todo incidente confirmado ganha um vetor).
2. Rodar a suíte completa (`npm test`), lint, typecheck e build, e
   confirmar o CI verde no `main` antes de liberar.
3. Publicar release com a correção e nota no CHANGELOG da release,
   sem expor quem reportou, salvo se a pessoa pedir o crédito.

### 3.4. Comunicar

- **Canal único:** release do GitHub. O projeto **não coleta e-mail** de
  quem usa, então não há como avisar cada usuário diretamente — o aviso
  na release e no `README.md` é o meio de comunicação.
- **O que comunicar:** versão afetada, o que o atacante conseguiria
  fazer (em linguagem simples), a versão corrigida e o que quem usa
  precisa fazer (atualizar; apagar varreduras antigas, se for o caso).
- **O que nunca comunicar:** detalhe técnico que permita explorar a
  falha antes da correção estar publicada.

### 3.5. Registrar (post-mortem)

Após a correção, registrar no `THREAT-MODEL.md` (nova versão) um
post-mortem curto com:

1. O que aconteceu (causa raiz, sem culpar pessoa);
2. O que foi corrigido e em qual commit/release;
3. Qual teste de regressão foi adicionado;
4. O que muda no processo para não se repetir (ex.: o `await` do rate
   limiting, descoberto pelo teste adversário de 2026-12-07, ganhou
   comentário no código proibindo a remoção sem reexecutar o teste).

## 4. Limites honestos deste plano

- **Um único mantenedor:** se ele estiver indisponível, os prazos podem
  estourar — nesse caso, o aviso público (seção 3.2) é a prioridade, e a
  correção sai assim que possível.
- **Sem telemetria:** o projeto não sabe quem usa qual versão, nem
  quantos usuários foram afetados. A gravidade é avaliada pelo impacto
  técnico, não pelo número de afetados.
- **Sem dado centralizado para apagar:** cada usuário guarda o próprio
  banco local (`data/shadow-ai-radar.db`). Se uma versão vazar dado para
  o relatório ou para o disco, a orientação de limpeza vai no aviso da
  release (o que apagar e onde).
