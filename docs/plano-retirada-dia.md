# Plano: dia de retirada, edição do pedido, contato e envio pelo BotConversa

Planejado em 23/11/2026, por cima do sistema de retirada que já existe (veja `docs/plano-retirada.md`). Pedidos do cliente:

1. **Dia de retirada:** a pessoa escolhe o dia, com uma opção "próximo dia útil".
2. **Edição do pedido:** o pedido pode ser editado antes de ficar pronto, pelo cliente e pela loja.
3. **Contato:** um botão de contato direto com a loja a partir do pedido.
4. **Mensagens ao cliente:** as mensagens de confirmar, pronto e cancelar passam pelo BotConversa. Se ele não estiver configurado ou falhar, quem clicou envia pelo WhatsApp pessoal, como hoje.

5. **Visão do cliente no celular:** melhorar a página do pedido e o bloco "Retirar na loja" para o celular (acrescentado em 24/11/2026).

As seções 1 a 5 estão abaixo. Faça todas.

---

# 1. Escolha do dia de retirada

## Regras

- **Dias de retirada:** só dias úteis, de segunda a sexta, menos os `FERIADOS` de `src/lib/retirada.ts`. O horário é sempre o da loja, das 8h às 17h30.
- **Dia mais cedo:** o **próximo dia útil depois de hoje** (horário de Brasília), seja qual for a hora do pedido. A loja confere e separa os pedidos de um dia para o outro.
  - Pedido de segunda (qualquer hora) → retirada a partir de terça.
  - Pedido de sexta à noite, sábado ou domingo → a partir de segunda.
- **Janela:** do dia mais cedo até **10 dias úteis** à frente, contando o dia mais cedo.
- **Duas opções no formulário:**
  1. **"Próximo dia útil"** já vem marcada e mostra a data, por exemplo "Próximo dia útil: terça-feira, 24/11". Guarde `tipo: "proximo-dia-util"`.
  2. **"Escolher outro dia"**: ao marcar, aparece a lista de dias. Use o componente `Seletor` (`src/components/forms/Seletor.tsx`, modo de uma escolha) com rótulos como "qua, 25/11" e "qui, 26/11". A primeira opção da lista é o próprio próximo dia útil. Guarde `tipo: "escolhido"`.
  - Se a pessoa marcar "Escolher outro dia" e não escolher nenhum, mostre o erro "Escolha o dia da retirada." com o mesmo padrão dos outros campos: `role="alert"` e foco no seletor, pelo `nome`.
- **O pedido guarda** `retirada: { data: "AAAA-MM-DD", tipo: "proximo-dia-util" | "escolhido" }`.
  - Pedidos antigos sem esse campo continuam funcionando: trate como opcional em todo lugar e mostre "Dia não informado".

## `src/lib/retirada.ts` (funções puras, com testes)

- `diasDeRetirada(instante: Date): { data: string; rotulo: string; rotuloLongo: string }[]` devolve a lista de dias da janela, já no fuso de Brasília.
  - `rotulo` é curto: "ter, 24/11".
  - `rotuloLongo` é por extenso: "terça-feira, 24/11".
- `proximoDiaDeRetirada(instante)` é o primeiro item dessa lista.
- `dataDeRetiradaValida(data, instante)` vale `true` se a data está na lista de `instante` **ou** na lista de 10 minutos antes. A folga evita recusar quem abriu o formulário pouco antes da meia-noite.
- `descreverRetirada(data, instante)` devolve "hoje", "amanhã" ou o `rotuloLongo`, para o painel e as mensagens.
- **Textos do `avisoDoPedido`:** o aviso de fim de semana não pode mais dizer "a retirada fica para segunda", porque agora o dia é escolhido.
  - Fim de semana: "Pedidos feitos no sábado ou no domingo são verificados na segunda-feira de manhã."
  - Fora do horário: o texto continua igual.
  - Os testes atuais de `avisoDoPedido` seguem passando: só o texto muda, o `tipo` e o `proximoDiaUtil` ficam iguais.

## Mensagens de WhatsApp

- **Confirmar:** "...Confirmamos o seu pedido {codigo} ({n} itens, {total}) e já começamos a separar para a retirada {quando}. Avisamos por aqui assim que estiver pronto..."
  - `{quando}` é "hoje", "amanhã" ou "na terça-feira, 24/11".
  - Sem data no pedido, fica a frase antiga.
- **Pronto:**
  - **Retirada marcada no futuro** (depois de hoje): "...está pronto. A retirada está marcada para {terça-feira, 24/11}, das 8h às 17h30, na R. Campos Sales, 508, Centro de Itatiba. O pagamento é feito na retirada."
  - **Retirada hoje ou já passou:** mantém a mensagem atual, que já diz "Pode retirar a partir de..." quando a loja está fechada.

## Site

- **`RetirarNaLoja.tsx`:**
  - Novo bloco "Quando você quer retirar?" entre a observação e o aceite: um `fieldset` com `legend` e dois rádios estilizados, com área de toque de 44 px.
  - A lista só é calculada no navegador, como a `previa` atual (o minuto vem do `useSyncExternalStore`). Antes de hidratar, mostre um espaço reservado da mesma altura, sem a data, para não pular.
  - Envie `retirada: { data, tipo }` no POST.
- **`app/api/retirada/route.ts`:**
  - Valide com zod que a data é `AAAA-MM-DD` e passa em `dataDeRetiradaValida(data, new Date())`. Se não passar, responda 422 com `erro: "data"`.
  - O carrinho mostra então "Esse dia não está mais disponível. Escolha outro." e recalcula a lista.
  - Mande a data também para o BotConversa, em `extra.retirada_em`.
- **`SucessoRetirada.tsx`:** mostrar "Retirada: terça-feira, 24/11 (próximo dia útil)" ou "(dia escolhido)".
- **`app/pedido/[id]/page.tsx`:** mostrar "Retirada marcada para terça-feira, 24/11, das 8h às 17h30" acima da linha do tempo, se houver data.
- **Painel (`app/painel/page.tsx` + `CartaoPedido.tsx`):**
  - Cada cartão mostra a linha "Retirada: ter, 24/11" com uma etiqueta: **hoje** (destaque azul), **amanhã**, ou **atrasado** (vermelho) quando a data passou e o pedido ainda não foi retirado nem cancelado. Indique também "próximo dia útil" ou "escolhido pelo cliente".
  - Nas abas Aguardando, Confirmado e Pronto, ordene por data de retirada (a mais próxima primeiro) e depois pela criação. Retirado e Cancelado continuam do mais novo para o mais antigo.
  - Acima das abas, um resumo: "Para retirar hoje: N pedido(s)". Conta os confirmados e prontos com data de hoje.

## Backend (`Backend Multsystems`)

Não é git. Copie os originais para `scratchpad\backup-backend-dia\` antes de editar.

- **`pedidoService.ts`:**
  - Acrescente `retirada?: { data: string; tipo: 'proximo-dia-util' | 'escolhido' }` em `Pedido` e em `NovoPedido`.
  - Grave o campo como veio.
- **`pedidosRoutes.ts`:**
  - Valide `retirada`: opcional, mas, se vier, a data precisa ser `AAAA-MM-DD`, uma data real do calendário e no máximo 60 dias à frente, e o tipo precisa ser um dos dois.
  - Não exija o campo, para não quebrar clientes antigos.
  - O backend não calcula dias úteis: essa regra é do site.

## Ambiente de teste

- Atualize `scripts/pedidos-exemplo.mjs` para mandar `retirada` em cada exemplo:
  - um para hoje (se hoje for dia útil; senão, o próximo dia útil);
  - um com data já passada, para aparecer "atrasado";
  - os demais em dias futuros.
  - Calcule as datas no próprio script, sem importar TypeScript.
- O `teste-local.ps1` copia o backend a cada execução; não precisa de outra mudança.

## Testes obrigatórios

- tsc, ESLint (`src app proxy.ts scripts`) e `next build` sem erros.
- Testes das funções puras, com o script em `scratchpad\teste-retirada\` rodado com o `tsx` que já está em `.teste-local\backend\node_modules\tsx\dist\cli.mjs`, a partir da pasta do site, por causa dos atalhos `@/`:
  - segunda 23/11 10h → primeiro dia ter 24/11, 10 dias, último sex 04/12;
  - sexta 27/11 19h → seg 30/11;
  - sábado 28/11 → seg 30/11;
  - domingo 29/11 23h59 → seg 30/11;
  - sexta 11/12 → seg 14/12;
  - com um feriado de teste injetado, o dia é pulado (exponha um parâmetro opcional de feriados, só para teste);
  - `dataDeRetiradaValida` recusa hoje, um sábado, uma data além da janela e um texto inválido, e aceita a data de 10 minutos antes da meia-noite.
- Os testes antigos de `avisoDoPedido` e das mensagens continuam passando. Atualize só o texto esperado do fim de semana, se o teste comparar o texto.
- Ponta a ponta com `teste-local -Exemplos`:
  - criar um pedido pelo carrinho com "Próximo dia útil";
  - criar outro com "Escolher outro dia";
  - ver os dois no painel com a data, a etiqueta e a ordem certa;
  - confirmar e conferir o link wa.me com a data na mensagem;
  - marcar como pronto um pedido de data futura e conferir a mensagem "marcada para";
  - ver a data em `/pedido/[id]`.
- Mandar para a API uma data inválida (sábado, hoje, data passada) → 422.
- Celular a 390 px e computador a 1440 px sem rolagem lateral, com o bloco de data aberto.

## Fora do escopo (seção 1)

- Escolher a hora (a retirada vale no horário todo).
- Limite de pedidos por dia.

---

# 2. Edição do pedido (cliente e loja)

## Regras

- **Quando dá para editar:** só com o estado `aguardando` ou `confirmado`. Com `pronto`, `retirado` ou `cancelado`, não dá; o backend responde 409.
- **O que o cliente pode mudar:**
  - quantidade de cada item (de 1 a 999);
  - remover itens (o pedido precisa ficar com pelo menos 1);
  - o dia de retirada, com as mesmas regras e a mesma validação da seção 1;
  - a observação.
  - Ele **não** pode acrescentar produtos novos nem trocar o nome ou o WhatsApp; para isso, fala com a loja.
- **O que a loja pode mudar:** tudo o que o cliente pode, mais o nome e o WhatsApp do cliente.
- **Preços:** os itens que ficam mantêm o preço gravado no pedido. O total é recalculado no backend.
- **Proteção da edição do cliente:** o link `/pedido/[id]` já é secreto (id aleatório de 16 bytes). Para editar, o cliente também digita os **4 últimos dígitos do WhatsApp** do pedido. A rota confere, com limite de 5 tentativas erradas por pedido a cada 10 min, contado pelo backend. Errou: "Os números não conferem."
- **Histórico:** cada edição entra no `historico` como `{ status: <atual>, em, evento: "editado", por: "cliente" | "loja", resumo: "Quantidade de Mouse: 2 → 1; dia: 25/11 → 26/11" }`. O resumo vem pronto do site, e o backend limita o tamanho.
- **Edição do cliente depois de confirmar:**
  - o pedido ganha `editadoPeloClienteEm` (data e hora);
  - o site avisa a loja pelo BotConversa: `enviarParaBotConversa({ tipo: "retirada_editada", ... })`, com o resumo da mudança;
  - no painel, o cartão mostra a etiqueta **"Editado pelo cliente"** (cor de atenção) até alguém mudar o estado do pedido.

## Backend

- Rota `PUT /api/pedidos/:id`, com o mesmo token `X-Site-Token`. Corpo: `{ por: "cliente" | "loja", resumo, itens?, retirada?, observacao?, cliente? }`.
- Valide tudo como no POST.
- `cliente` só é aceito com `por: "loja"`.
- Os `itens` precisam ser um subconjunto dos itens atuais (mesmo código), só com outra quantidade. O preço é o gravado, ignore o que vier.
- Grave de forma atômica, pela mesma fila de escrita.
- Mudar o estado (PATCH) limpa o `editadoPeloClienteEm`.

## Site

- **Cliente (`app/pedido/[id]/page.tsx` + componente cliente `EditarPedido.tsx`):**
  - Com o estado `aguardando` ou `confirmado`, aparece o botão "Alterar pedido".
  - Ele abre um formulário na própria página: primeiro os 4 dígitos, depois as quantidades com `+`/`−` (reaproveite o visual do `ControleCarrinho`), "Remover", o dia (mesmo componente da seção 1) e a observação.
  - O formulário envia para uma Server Action ou rota `POST /api/pedido/[id]/editar`, que confere os dígitos e o estado e chama o backend.
  - Se der certo, a página atualiza e mostra "Pedido atualizado". Se o pedido já estava confirmado, mostra também "A loja foi avisada da mudança."
  - Com `pronto` ou depois, o botão não aparece e fica o texto "O pedido já está pronto. Para mudar algo, fale com a loja.", ao lado do botão de contato (seção 3).
- **Loja (painel):**
  - Nos cartões `aguardando` e `confirmado`, botão "Editar", que abre o mesmo formulário dentro do cartão, sem pedir os 4 dígitos, mais os campos nome e WhatsApp.
  - Server Action `editarPedido` com `exigirPainel()`.
  - Na lista do histórico do cartão, as edições aparecem como "Editado pelo cliente às 10:32: …".

---

# 3. Botão de contato direto com a loja

- **Em `/pedido/[id]` e na tela de sucesso (`SucessoRetirada.tsx`):** botão verde "Falar com a loja sobre este pedido", com o ícone do WhatsApp. Ele abre `wa.me/<WhatsApp da loja>` com o texto "Olá! Quero falar sobre o meu pedido de retirada {codigo}." O número vem de `getContato().whatsapp`; na tela de sucesso, que é cliente, passe por prop ou use o mesmo padrão do `PaginaCarrinho`.
- O botão "Falar com a loja" que já existe na página do pedido passa a usar esse texto com o código.
- Registre o clique com `evento("contato_pedido", { codigo, status })`.

---

# 4. Mensagens ao cliente pelo BotConversa, com o WhatsApp pessoal como reserva

Vale para **confirmar, pronto e cancelar**. "Retirado" continua sem mensagem.

## Envio

- **Nova função em `src/lib/botconversa.ts`:** `enviarMensagemAoCliente(dados): Promise<boolean>`. Ela **espera** a resposta, com limite de 6 s, ao contrário do `enviarParaBotConversa`, que manda depois e não espera. Devolve `true` só se `BOTCONVERSA_WEBHOOK_URL` existe e a resposta é 2xx.
- **Payload** no mesmo formato dos outros eventos:
  - `tipo`: `"retirada_confirmada" | "retirada_pronta" | "retirada_cancelada"`;
  - `phone` e `telefone` do **cliente**, com `normalizarTelefone`;
  - `nome`;
  - `mensagem`: o texto completo, o mesmo das funções `mensagemConfirmar`, `mensagemPronto` e `mensagemCancelar`;
  - `codigo` do pedido, `link` (`/pedido/id`), `retirada_em` e `status`.
- Pode haver uma variável `BOTCONVERSA_WEBHOOK_URL_CLIENTE` para um webhook separado. Sem ela, use `BOTCONVERSA_WEBHOOK_URL`. Documente no `.env.example` e no README.

## `mudarStatus` (`src/lib/painel-actions.ts`)

1. Faz o PATCH do estado.
2. Monta a mensagem e chama `enviarMensagemAoCliente`.
3. Se deu certo, devolve `{ ok: true, enviadoPor: "botconversa" }`.
4. Se não deu (sem webhook, erro ou tempo esgotado), devolve `{ ok: true, enviadoPor: null, whatsapp: <link wa.me> }`.
5. O PATCH também grava no histórico como a mensagem saiu (`aviso: "botconversa" | "whatsapp-manual"`). Use o campo opcional `via` no corpo do PATCH e guarde-o na entrada do histórico.
   - Para isso, faça o envio **antes** de responder e mande o `via` no mesmo PATCH. A ordem fica: validar a transição pelo estado atual (GET), montar a mensagem, tentar o BotConversa e, por fim, o PATCH com o `via`.
   - Se o PATCH falhar depois de o BotConversa ter enviado, registre no log e mostre o erro. É raro: a transição já foi checada antes.

## Painel (`CartaoPedido.tsx`)

- **Pare de abrir a aba do WhatsApp antes da resposta.** O clique só chama a action.
- **Enviado pelo BotConversa:** mostre no cartão a mensagem verde "Mensagem enviada ao cliente pelo BotConversa." e não abra nada.
- **Não enviado:** mostre a faixa amarela "O BotConversa não enviou. Envie pelo seu WhatsApp:" com o botão "Enviar pelo WhatsApp", um link `<a target="_blank">` para o `wa.me`. Esse é um clique direto, então nenhum navegador bloqueia.
- **No histórico do cartão:** "Confirmado às 10:32 · mensagem pelo BotConversa" ou "· enviar pelo WhatsApp".
- **Faixa amarela que não some:** o link do WhatsApp continua disponível enquanto o pedido estiver naquele estado, mesmo depois do `router.refresh()`. Guarde no estado do componente o último resultado de cada pedido. Se a página for recarregada, o histórico com `whatsapp-manual` mostra de novo o botão "Enviar pelo WhatsApp", com a mensagem do estado atual.

## README

Seção "BotConversa: mensagens da retirada". O usuário vai configurar:
- no BotConversa, um fluxo ligado ao webhook que, para os tipos `retirada_confirmada`, `retirada_pronta` e `retirada_cancelada`, envia ao contato o campo `mensagem`;
- a observação: fora da janela de 24 h do WhatsApp, a API oficial exige um modelo de mensagem aprovado, então o fluxo pode precisar de um modelo com a variável da mensagem.

## Testes extras (além dos da seção 1)

- **Edição do backend:**
  - em `pronto` → 409;
  - item que não estava no pedido → 400;
  - `cliente` com `por: "cliente"` → 400;
  - total recalculado;
  - histórico gravado.
- **Edição pelo site:**
  - dígitos errados → recusa;
  - 6ª tentativa → 429;
  - cliente edita um pedido confirmado → etiqueta "Editado pelo cliente" no painel, que some ao marcar como pronto.
- **Edição pela loja:** muda o nome e uma quantidade, e o total muda.
- **BotConversa sem URL (o padrão local):** confirmar mostra a faixa amarela com o link certo, e o histórico grava `whatsapp-manual`.
- **BotConversa com URL:** crie um receptor local simples no scratchpad (um `node` com `http.createServer` na porta 8090 que responde 200 e grava o corpo num arquivo). Aponte `BOTCONVERSA_WEBHOOK_URL_CLIENTE=http://localhost:8090` no `.env.local` só durante o teste e depois tire. Confira que confirmar mostra "enviada pelo BotConversa", que o corpo recebido tem o `mensagem` certo e o telefone do cliente, e que o histórico grava `botconversa`. Teste também o receptor respondendo 500 → faixa amarela.
- **Botão de contato:** o `href` tem o número da loja e o código do pedido.
- **Layout:** 390 px e 1440 px sem rolagem lateral, com o formulário de edição aberto (página do pedido e painel).

## Fora do escopo (seções 2 a 4)

- Acrescentar produtos novos a um pedido existente.
- Cliente trocar o próprio nome ou WhatsApp.
- Envio automático da mensagem de "retirado".
- Reenvio automático se o BotConversa falhar (fica a reserva manual).


---

# 5. Visão do cliente no celular (página do pedido e bloco "Retirar na loja")

Pedido do cliente em 24/11/2026: melhorar a experiência **no celular**. A referência é 390 px de largura. O computador não pode piorar.

## Página do pedido `/pedido/[id]`

- **Topo compacto:** nada de banner grande. Mostre a trilha e, logo abaixo, um **cartão de estado** que ocupa a largura toda. Ele tem:
  - ícone e cor por estado: aguardando em azul-claro, confirmado em azul, pronto em verde, retirado em cinza, cancelado em vermelho;
  - o nome do estado, grande;
  - uma frase do que acontece agora, por exemplo "Estamos separando o seu pedido" ou "Pode vir retirar";
  - o código do pedido, com o botão "Copiar código" (`navigator.clipboard`), que mostra "Copiado!" por 2 s;
  - em destaque, o **dia da retirada**: "Retire na terça-feira, 24/11 · 8h às 17h30".
- **Linha do tempo:** no celular, uma faixa horizontal compacta com 4 etapas (bolinhas ligadas por uma linha, rótulos curtos embaixo, a atual destacada). Os horários de cada etapa ficam num "Ver histórico" que abre e fecha e lista também as edições. No computador pode continuar como está, se ficar melhor.
- **Itens:** lista enxuta. Nome em até 2 linhas, "2 × R$ 59,90" embaixo e o subtotal à direita, mais o total em destaque e a nota "Pagamento na loja, na retirada".
- **Barra fixa no rodapé (só celular, `md:hidden`):** botões "Falar com a loja", verde com o ícone do WhatsApp, e "Alterar pedido", este só quando dá para editar.
  - Altura mínima de 48 px.
  - Use `padding-bottom: env(safe-area-inset-bottom)`.
  - Dê à página um espaço embaixo para a barra não cobrir o conteúdo.
  - Esconda o botão flutuante do WhatsApp (`WhatsAppFab`) nesta página, para não sobrepor. Por exemplo, com uma prop ou com uma regra por rota, como a `BuscaTopo` já faz com `usePathname`.
  - O aviso de cookies não pode ficar por cima da barra: confira e ajuste a posição.
- **Onde retirar:** endereço e horário, com o botão "Como chegar" na largura toda (link do Maps).
- **Formulário de edição no celular:**
  - abre na própria página, rola até ele e põe o foco no primeiro campo;
  - os botões `+`/`−` têm 44 px;
  - o botão "Salvar alterações" fica preso ao rodapé enquanto o formulário está aberto.
- **Atualização:** com `aguardando`, `confirmado` ou `pronto`, a página se atualiza sozinha a cada 60 s (`router.refresh()`), como o painel, para o cliente ver a mudança de estado sem recarregar.

## Bloco "Retirar na loja" e tela de sucesso

- **Ao tocar em "Retirar na loja" no celular,** role suavemente até o bloco e ponha o foco no campo do nome. Com "reduzir movimento" ligado, role sem animação.
- **Organize o formulário em 3 partes com subtítulos curtos:** "1. Seus dados", "2. Dia da retirada" e "3. Confirmar" (aceite, prévia do aviso e resumo "N itens · R$ total · pagamento na loja").
- **Teclado do celular:** os campos usam fonte de 16 px ou mais, para o iPhone não dar zoom (confira o `classeCampo`). Use `inputMode`, `autoComplete` e `enterKeyHint` adequados.
- **Escolha do dia no celular:** em vez da lista do `Seletor`, use **etiquetas que rolam para o lado** ("ter 24/11", "qua 25/11"…), com encaixe (`snap-x`), a escolhida em destaque e sem rolagem lateral da página. No computador pode ser a mesma faixa ou o `Seletor`, o que ficar melhor. A opção "Próximo dia útil" continua sendo a primeira e já vem marcada.
- **Botão de enviar:** no celular, enquanto o bloco estiver aberto e visível, mostra "Enviar pedido · R$ total" preso ao rodapé (com a área segura do iPhone). Garanta que ele não fique por cima dos campos nem do aviso de cookies.
- **Tela de sucesso, no celular:**
  - ícone de sucesso grande;
  - "Pedido R-1042 enviado!", com o botão de copiar o código;
  - o dia da retirada;
  - o aviso de dia e hora;
  - os botões empilhados na largura toda: "Acompanhar pedido", "Falar com a loja" e "Continuar comprando";
  - a dica "Guarde o link do pedido para acompanhar e alterar."

## Testes (seção 5)

- Em 390 px e 360 px:
  - sem rolagem lateral (`scrollWidth`) na página do pedido em cada estado, no bloco aberto e na tela de sucesso;
  - a barra fixa não cobre o último conteúdo;
  - nada de botão flutuante sobreposto;
  - foco correto ao abrir o bloco e o formulário de edição;
  - copiar o código funciona.
- Em 1440 px, sem piorar o layout.
- Mande capturas de 390 px da página do pedido (aguardando e pronto), do bloco aberto e da tela de sucesso no relatório: salve no scratchpad e cite os caminhos.


---

# 5.1 Ajuste (24/11/2026): "Escolher outro dia" abre um MODAL

Substitui as etiquetas que rolavam para o lado (seção 5) e o `Seletor` (seção 1), **no celular e no computador**.

- **No formulário,** a opção "Próximo dia útil" continua marcada por padrão. A segunda opção vira o botão **"Escolher outro dia"**:
  - sem data escolhida, mostra "Escolher outro dia";
  - depois da escolha, mostra a data ("quarta-feira, 26/11") e o link "Trocar dia".
- **O modal:**
  - **Celular (menos de 640 px):** gaveta que sobe de baixo, na largura toda, até 90 dvh, com rolagem por dentro.
  - **Computador:** caixa centralizada de até 480 px.
  - Reaproveite o visual e as animações de `modal-fundo`/`modal-caixa` do `ModalTipoOrcamento` e do `AvisoSabado`.
  - **Cabeçalho:** "Escolha o dia da retirada", a linha "Retirada de segunda a sexta, das 8h às 17h30" e o botão fechar (X).
  - **Corpo, em forma de calendário:**
    - os dias úteis da janela (os mesmos 10 da seção 1), agrupados por semana, numa grade de 5 colunas (seg a sex) com o cabeçalho "seg ter qua qui sex";
    - cada dia é um botão de no mínimo 44 × 44 px, com o número do dia grande e o mês pequeno;
    - dias fora da janela (antes do primeiro dia possível, ou feriado) aparecem apagados e desabilitados, para completar a semana;
    - o "próximo dia útil" leva a marquinha "mais cedo";
    - o dia escolhido fica em destaque (fundo `brand`, texto branco);
    - acima de cada semana, o rótulo "Semana de 24/11";
    - se a janela passar para o mês seguinte, mostre o nome do mês na troca.
  - **Rodapé fixo do modal:** "Confirmar: quarta-feira, 26/11" (desabilitado até escolher) e "Cancelar". No celular, com a área segura do iPhone.
- **Acessibilidade:**
  - `role="dialog"`, `aria-modal`, `aria-labelledby`;
  - o foco vai para o dia escolhido (ou o primeiro disponível) ao abrir e volta para o botão "Escolher outro dia" ao fechar;
  - fecha com Esc e tocando fora;
  - a grade usa `role="radiogroup"` com cada dia `role="radio"` e `aria-checked`, e as setas do teclado navegam entre os dias;
  - o rótulo acessível de cada dia é por extenso ("quarta-feira, 26 de novembro").
- **Responsivo:**
  - sem rolagem lateral em 360, 390, 768 e 1440 px;
  - em 360 px a grade de 5 colunas precisa caber (dias com pelo menos 44 px e espaçamento menor);
  - trave a rolagem da página enquanto o modal estiver aberto, como os outros modais fazem.
- **Componente:** `src/components/carrinho/ModalDiaRetirada.tsx`. Ele recebe a lista de `diasDeRetirada`, o dia atual e `aoEscolher`, e é reutilizado na edição do pedido (página do pedido e painel).
- **Testes:**
  - abrir, escolher, confirmar e ver a data no formulário;
  - Esc e toque fora fecham sem mudar;
  - foco correto;
  - teclado com as setas;
  - as 4 larguras sem rolagem lateral;
  - capturas de 390 px e 1440 px do modal aberto no relatório.


---

# 6. Padronização das etapas do pedido (24/11/2026)

Pedido do cliente: o cliente e a loja veem os mesmos nomes, cores e ícones em todo lugar: linha do tempo, abas do painel, etiquetas, botões e campos acima deles. Hoje a mesma etapa aparece como "Aguardando" num lugar e "Pedido recebido" em outro.

## Tabela única (fonte da verdade)

Crie em `src/lib/retirada.ts` um único objeto `ETAPAS`, usado por **todas** as telas. Ele substitui o `ROTULO_STATUS` e qualquer rótulo solto no código.

| status (código, não muda) | nome curto | nome na linha do tempo | frase para o cliente | cor | ícone (lucide) |
|---|---|---|---|---|---|
| `aguardando` | Recebido | Pedido recebido | Recebemos seu pedido. Vamos conferir e confirmar pelo WhatsApp. | azul-claro (`brand/10` + texto `brand`) | `Inbox` |
| `confirmado` | Confirmado | Confirmado, em separação | Pedido confirmado. Estamos separando os produtos. | azul (`brand` + branco) | `PackageCheck` |
| `pronto` | Pronto | Pronto para retirada | Pode vir retirar no dia marcado, no horário da loja. | verde (`#00875a`) | `Store` |
| `retirado` | Retirado | Retirado | Pedido retirado. Obrigado pela compra! | cinza (`muted`) | `CircleCheck` |
| `cancelado` | Cancelado | Cancelado | Este pedido foi cancelado. | vermelho (`red-700`) | `CircleX` |

- O **código** do status (`aguardando` etc.) continua igual no backend e na API. Só os textos e o visual mudam.
- Cada etapa tem também a **ação** que leva a ela, usada nos botões do painel:
  - `confirmado`: "Confirmar pedido"
  - `pronto`: "Marcar como pronto"
  - `retirado`: "Marcar como retirado"
  - `cancelado`: "Cancelar pedido"
- Um único componente `EtiquetaEtapa` (pílula com ícone + nome curto, nas cores da tabela) é usado em todo lugar onde aparece o estado: cartão do painel, página do pedido, tela de sucesso e histórico.
- Um único componente `LinhaDoTempo` (Recebido → Confirmado → Pronto → Retirado) é usado na página do cliente **e** no cartão do painel, com o mesmo desenho: bolinhas com o ícone, a etapa atual destacada na cor dela e as concluídas com check. Na versão compacta do painel, com as mesmas regras de celular da seção 5. Para `cancelado`, a linha mostra até onde chegou e a etiqueta vermelha "Cancelado".

## Painel

- **Abas:** "Recebidos (N)", "Confirmados (N)", "Prontos (N)", "Retirados" e "Cancelados", com o ícone e a cor de cada etapa, na mesma ordem da linha do tempo.
- **Cartão:** etiqueta da etapa no topo, depois a mesma linha do tempo compacta do cliente, a data de retirada (seção 1) e os botões.
- **Botões:**
  - o **próximo passo** é sempre o botão principal, na cor da etapa de destino;
  - "Editar" e "Cancelar pedido" são secundários, com contorno;
  - todos com a mesma altura (44 px) e o mesmo estilo em todos os cartões.

## "Campos acima" (formulários)

Use o mesmo padrão visual nos formulários de pedido: o bloco "Retirar na loja", a edição do pedido pelo cliente e pela loja, e o login do painel.

- **Campos:** `Campo` + `classeCampo` com altura de 48 px, rótulo acima em `text-small font-semibold`, "opcional" à direita do rótulo (como no `Seletor`), erro embaixo com `role="alert"`.
- **Títulos das partes:** "1. Seus dados", "2. Dia da retirada", "3. Confirmar", no mesmo estilo.
- **Botões:**
  - **primário:** `brand`, 48 a 52 px, na largura toda no celular;
  - **secundário:** com contorno;
  - **perigo:** "Cancelar pedido", contorno vermelho.
- **Mesmos textos em todo lugar:** "Salvar alterações", "Cancelar", "Enviar pedido de retirada", "Alterar pedido".

## Mensagens e textos

- As mensagens de WhatsApp e os textos da página do pedido usam os mesmos nomes da tabela ("confirmado", "pronto para retirada").
- O README ganha a tabela das etapas.

## Testes (seção 6)

- Procure no código (`src`, `app`) se sobrou algum rótulo antigo solto ("Aguardando", "Pedido recebido", "Confirmado, em separação" fora da tabela, etc.). Tudo deve vir de `ETAPAS`.
- Capturas de 390 px e 1440 px:
  - painel com as abas;
  - um cartão em cada etapa;
  - página do pedido em cada etapa, incluindo cancelado;
  - confira que nome, cor e ícone de cada etapa são iguais nas duas telas.
