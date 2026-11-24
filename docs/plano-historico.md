# Plano: histórico dos pedidos de retirada

Planejado em 24/11/2026, por cima do sistema de retirada (`docs/plano-retirada.md` e `docs/plano-retirada-dia.md`). O cliente pediu as três partes:

1. **"Ver histórico" de cada pedido:** mais claro, com o mesmo componente na página do cliente e no painel.
2. **"Meus pedidos":** o cliente vê os pedidos que fez neste aparelho, sem login.
3. **Histórico no painel da loja:** busca, filtro por período e pedidos retirados e cancelados organizados por dia.

Regra geral: tudo segue a tabela `ETAPAS` (`src/lib/retirada.ts`) e os componentes `EtiquetaEtapa` e `LinhaDoTempo`. Nada de rótulo, cor ou ícone novo solto. Os campos e botões seguem o padrão da seção 6 de `plano-retirada-dia.md`: mesma altura, mesmo estilo e alinhados.

---

## 1. "Ver histórico" do pedido

Crie um componente único `src/components/pedido/HistoricoDoPedido.tsx`, usado em `app/pedido/[id]/page.tsx` (no lugar da função `Historico`) e no cartão do painel (`CartaoPedido.tsx`). Ele tem a prop `para: "cliente" | "loja"`.

- **Formato:** linha vertical (`<ol>`).
  - Cada acontecimento tem uma bolinha com ícone à esquerda e o texto à direita.
  - Uma linha fina liga as bolinhas, passando entre elas e não por cima, como na `LinhaDoTempo`.
  - A ordem é a do tempo (o mais antigo em cima).
- **Agrupado por dia,** com um subtítulo pequeno: "Hoje", "Ontem" ou "seg, 23/11" (fuso de Brasília).
- **Cada item mostra:**
  - **Mudança de etapa:** bolinha na cor da etapa (`ETAPAS`), o título é o nome da linha do tempo ("Pedido recebido", "Confirmado, em separação"…) e o horário "10:32" em `<time dateTime>`. Se o pedido foi cancelado com motivo: "Cancelado: produto sem estoque".
  - **Edição:** bolinha cinza com o ícone `Pencil`. Título "Pedido alterado por você" (ou "pelo cliente" na visão da loja) ou "Pedido alterado pela loja". O `resumo` vira uma lista de tópicos, separando por "; ": "Quantidade de Mouse: 2 → 1" e "Dia: 25/11 → 26/11".
  - **Só na visão da loja:** abaixo do título, a linha pequena "Mensagem enviada pelo BotConversa" ou "Mensagem para enviar pelo WhatsApp", que vem do `aviso`/`via` gravado. O cliente não vê isso.
- **Abre e fecha:**
  - No cliente, mantenha "Ver histórico (N)". Fechado por padrão, mostra só o último acontecimento como prévia ("Último: Confirmado hoje às 10:32").
  - No painel, mostre os 3 últimos e "Ver tudo (N)".
- **Acessibilidade:** botão de abrir com `aria-expanded`; as horas por extenso para o leitor de tela ("24 de novembro, 10:32").

## 2. "Meus pedidos" (cliente, sem login)

- **Lista local:** `src/lib/meus-pedidos.ts` guarda no `localStorage` (chave `meus-pedidos`) até 30 itens `{ id, codigo, criadoEm }`, o mais novo primeiro e sem repetir.
  - Leitura e gravação com try/catch, como `src/lib/cadastro.ts`.
  - Exponha um hook com `useSyncExternalStore` para o contador e a lista se atualizarem.
  - O pedido entra na lista quando ele é criado (`SucessoRetirada`) **e** quando a pessoa abre `/pedido/[id]` (componente cliente pequeno que registra ao montar). Assim, quem abre o link que recebeu no WhatsApp também passa a ver o pedido na lista.
- **Rota `POST /api/meus-pedidos`** com corpo `{ ids: string[] }`.
  - No máximo 30 ids, cada um conferido com `idValido`.
  - Para cada id busca o pedido no backend, em paralelo e com tolerância a falha de um deles.
  - Devolve **só** o resumo: `{ id, codigo, status, criadoEm, atualizadoEm, retirada, total, unidades, primeiroItem, itens }`, sem telefone, e-mail ou nome.
  - Ids que não existem são ignorados e voltam na lista `removidos`, para o navegador tirá-los.
  - Limite de 20 chamadas por IP a cada 10 min, como em `/api/retirada`.
  - Sem `PEDIDOS_API_URL`: 503.
- **Página `app/meus-pedidos/page.tsx`** (`noindex`, bloqueada no `robots.ts`, fora do sitemap). O conteúdo é um componente cliente:
  - **Duas seções:**
    - "Em andamento": recebido, confirmado e pronto, com a retirada mais próxima primeiro.
    - "Anteriores": retirado e cancelado, os mais recentes primeiro.
  - **Cartão de cada pedido:**
    - código e `EtiquetaEtapa`;
    - "Retirada: ter, 24/11" (ou "Já pode retirar", seguindo `textoDaRetirada`);
    - primeiro item + "e mais N itens";
    - total;
    - os botões "Acompanhar pedido" (principal) e "Falar com a loja" (`BotaoContatoPedido`), com o mesmo tamanho e lado a lado no computador;
    - o link pequeno "Tirar da lista", que remove só do aparelho e pede confirmação simples.
  - **Pronto:** um pedido com essa etapa ganha destaque verde no topo da lista ("Pronto para retirada").
  - **Lista vazia:** "Você ainda não fez pedidos de retirada neste aparelho.", o botão "Ver produtos" e a dica "Recebeu o link do pedido pelo WhatsApp? Abra por ele que o pedido aparece aqui."
  - **Carregamento:** esqueleto com 2 cartões. **Erro:** mensagem com "Tentar de novo".
  - **Nota no rodapé:** "Os pedidos ficam guardados só neste navegador. Em outro celular ou computador, abra pelo link do pedido."
  - **Atualização:** a cada 60 s enquanto houver pedido em andamento e a aba estiver visível.
- **Por onde se chega:**
  - menu do celular (`MobileNav`), item "Meus pedidos";
  - rodapé (`Footer`), na coluna de ajuda ou atendimento;
  - tela de sucesso (link "Ver meus pedidos");
  - estado vazio do carrinho, se já houver pedidos na lista.
  - No topo do computador, **não** acrescente item ao menu principal (ele já foi enxugado). Pode haver um ícone pequeno com contador só se houver pedido em andamento; deixe isso para uma etapa futura.

## 3. Histórico no painel da loja

`app/painel/page.tsx` + componentes do painel.

- **Busca:**
  - campo "Buscar por código, nome ou telefone" acima das abas;
  - um formulário GET com `?q=`, sem JavaScript obrigatório;
  - encontra em **todas** as etapas;
  - o código pode vir sem o "R-" e em qualquer caixa;
  - o telefone casa pelos dígitos (pelo menos 4);
  - o nome casa sem acento e sem diferença de maiúsculas;
  - com `q`, as abas dão lugar a "N resultados para "…"", com o link "Limpar busca", e cada cartão mostra a `EtiquetaEtapa`.
- **Abas Retirados e Cancelados:**
  - **Filtro de período** com botões-pílula: "Hoje", "7 dias", "30 dias" (o padrão) e "Tudo". Fica em `?periodo=`, pela data em que o pedido chegou à etapa (a última entrada do histórico com esse status).
  - **Agrupado por dia,** com o cabeçalho "seg, 23/11 · 4 pedidos · R$ 1.230,00".
  - **Linha compacta** em vez do cartão grande: código, nome, unidades, total, hora e etapa, numa linha que abre (`details`) e mostra o cartão completo e o histórico.
  - **Resumo no topo:** "Retirados em 30 dias: N pedidos · R$ total" (ou "Cancelados…").
  - **Paginação:** 50 por vez, com o botão "Carregar mais" (`?mais=2`, `?mais=3`…). Tire o "Mostrando os 50 mais recentes" atual.
- **Abas em andamento:** continuam como estão, com o histórico novo (seção 1) dentro do cartão.
- **Busca e filtro no servidor do Next,** sobre a lista do backend. O backend não muda.
- **Uma função pura** para busca, período, agrupamento e soma, em `src/lib/painel-historico.ts`, com testes.

## Testes obrigatórios

- tsc, ESLint (`src app proxy.ts scripts`) e `next build` sem erros.
- Testes das funções puras (script no scratchpad, rodado com o tsx de `.teste-local\backend\node_modules\tsx\dist\cli.mjs` a partir da pasta do site):
  - agrupamento por dia ("Hoje", "Ontem", data);
  - divisão do resumo da edição em tópicos;
  - busca por código ("1004", "r-1004"), nome sem acento ("fabio" acha "Fábio") e telefone por dígitos;
  - filtro de período;
  - soma por dia;
  - lista local de meus pedidos: sem repetir, no máximo 30, a ordem.
- **Ponta a ponta** com `teste-local -Exemplos`:
  - fazer um pedido pelo carrinho e ver em `/meus-pedidos`;
  - abrir o link de outro pedido de exemplo e ver que ele entrou na lista;
  - "Tirar da lista";
  - editar um pedido e ver a edição em tópicos no histórico do cliente e do painel;
  - na loja, ver "Mensagem enviada pelo…"; no cliente, não;
  - buscar no painel por código, nome e telefone;
  - filtrar Retirados por período e ver o agrupamento por dia e as somas;
  - "Carregar mais", se houver mais de 50 pedidos (crie pedidos extras só no teste, se precisar).
- **Segurança:**
  - `/api/meus-pedidos` não devolve telefone, e-mail nem nome;
  - id inválido é ignorado;
  - mais de 30 ids → 422;
  - 21ª chamada → 429.
- **Layout:** 360, 390 e 1440 px sem rolagem lateral em `/meus-pedidos` (vazia e com pedidos), no histórico aberto (cliente e painel) e no painel com busca e período. Botões do mesmo tamanho e alinhados. Mande capturas no relatório.

## Fora do escopo

- Conta e login do cliente.
- Sincronizar "Meus pedidos" entre aparelhos.
- Exportar relatório (CSV/planilha) no painel.
