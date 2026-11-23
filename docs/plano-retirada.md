# Plano: retirada na loja

Planejado em 23/11/2026. Decisões do cliente:

- **Avisos ao cliente:** no painel, os botões "Confirmar" e "Pronto" abrem o WhatsApp com a mensagem já escrita; a pessoa da loja só aperta enviar. Não há envio automático.
- **Onde os pedidos ficam:** no backend da Discloud (pasta `C:\Users\tecnico1\Desktop\Backend Multsystems`), num arquivo JSON.
- **Pagamento:** na loja, na hora de retirar. O site só reserva.
- **Painel:** página `/painel` no site, com uma senha única da loja.

## Fluxo

1. **Cliente monta o carrinho.** Clica em "Retirar na loja", informa nome, WhatsApp e e-mail (opcional) e marca o aceite. O pedido é criado com o estado **aguardando**.
2. **O site mostra a confirmação na hora.** Aparecem o código do pedido (ex.: `R-1042`), o que acontece agora (texto conforme dia e hora, abaixo) e o link da página de acompanhamento `/pedido/[id]`.
3. **A loja vê o pedido em `/painel`.** Confere o estoque e clica em **Confirmar**: o estado vira **confirmado** ("Confirmado, em separação"), a loja começa a separar e abre o WhatsApp com a mensagem de confirmação.
4. **Separação terminada.** A loja clica em **Pronto para retirada**: o estado vira **pronto** e abre o WhatsApp com a mensagem para vir buscar.
5. **Cliente retira e paga.** A loja clica em **Retirado**. Também existe **Cancelar**, com motivo opcional e mensagem de cancelamento no WhatsApp.

Os estados possíveis são `aguardando → confirmado → pronto → retirado`, mais `cancelado`.

## Regras de dia e hora

A data e a hora são as de Brasília (`America/Sao_Paulo`). Use `src/data/horario-loja.ts`, que já tem o horário da loja e o corte do sábado. Pedido de retirada vale só em dias úteis, de segunda a sexta, das 8h às 17h30, mesmo nos sábados em que a loja ainda abre até 12/12.

A função pura `avisoDoPedido(instante: Date)` fica em `src/lib/retirada.ts` e devolve `{ tipo, titulo, texto, proximoDiaUtil }`:

- **`horario`:** dia útil, dentro do horário. "Recebemos seu pedido. Vamos conferir o estoque e confirmar pelo WhatsApp em breve."
- **`fora-do-horario`:** dia útil, antes das 8h ou depois das 17h30. "Recebemos seu pedido fora do horário de atendimento. Verificamos os pedidos todos os dias de manhã e confirmamos pelo WhatsApp. A retirada é feita só no horário de funcionamento (seg a sex, 8h às 17h30)." Se for depois das 17h30, cite o próximo dia útil ("amanhã" ou "segunda-feira").
- **`fim-de-semana`:** sábado ou domingo. "Pedidos feitos no sábado ou no domingo são verificados na segunda-feira de manhã. A retirada fica para segunda-feira, a partir das 8h."

Feriados não entram por enquanto. Deixe um `TODO` com uma lista vazia de feriados que a função já consulte.

Esse texto aparece em três lugares: no carrinho, antes de enviar (prévia do que vai acontecer); na tela de sucesso; e na página `/pedido/[id]` enquanto o estado for `aguardando`.

## Mensagens de WhatsApp do painel

O painel monta o link `https://wa.me/<telefone do cliente>?text=...`.

Cada estado tem a sua mensagem própria, e o painel só oferece a ação seguinte ao estado atual. No painel e na página do cliente, o estado `confirmado` aparece como **"Confirmado, em separação"**.

- **Confirmar:** "Olá, {primeiro nome}! Aqui é da Multsystems. Confirmamos o seu pedido {codigo} ({n} itens, {total}) e já começamos a separar. Avisamos por aqui assim que estiver pronto para retirar. O pagamento é feito na loja, na retirada (Pix, dinheiro ou cartão em até 3x sem juros). Acompanhe: {link /pedido/id}"
- **Pronto:** "Olá, {primeiro nome}! Seu pedido {codigo} está pronto para retirada na Multsystems: R. Campos Sales, 508, Centro de Itatiba. Horário: seg a sex, 8h às 17h30. O pagamento é feito na retirada. Até já!"
  - Se o pedido ficar pronto fora do horário ou no fim de semana, acrescente "Pode retirar a partir de {próximo horário de abertura}."
- **Cancelar:** "Olá, {primeiro nome}. Infelizmente não conseguimos atender o pedido {codigo}{: motivo}. Se quiser, respondemos por aqui com uma alternativa."

## Backend (Discloud)

A pasta **não** é um repositório git. Antes de editar qualquer arquivo existente, copie-o para uma pasta de backup no scratchpad.

**Arquivos novos:**

`src/services/pedidoService.ts`
- Lê e grava `pedidos.json`. O caminho vem de `PEDIDOS_PATH`, com padrão `./dados/pedidos.json`; crie a pasta se faltar.
- Grava de forma atômica: escreve num arquivo temporário e depois renomeia.
- Serializa as escritas com uma fila em memória, para dois pedidos simultâneos não se sobrescreverem.
- Gera o código sequencial `R-1001`, `R-1002`… e um `id` aleatório de 16 bytes em hex, que é usado no link público.
- Cada pedido tem `{ id, codigo, status, criadoEm, atualizadoEm, historico: [{status, em}], cliente: {nome, whatsapp, email?}, itens: [{codigo, nome, quantidade, preco}], total, observacao?, motivoCancelamento?, aviso: tipo do aviso no momento do pedido }`.

`src/routes/pedidosRoutes.ts`
- Todas as rotas exigem o cabeçalho `X-Site-Token` igual a `SITE_API_TOKEN`, comparado com `textosIguais` de `services/seguranca.ts`. Sem o token, responde 401.
- Nenhuma rota fica aberta ao navegador: quem chama é o servidor do Next.
- `POST /api/pedidos` cria o pedido. Valide tudo: limites de tamanho, até 50 itens, quantidade de 1 a 999 e preço maior ou igual a 0.
- `GET /api/pedidos?status=...` lista os pedidos, mais novos primeiro.
- `GET /api/pedidos/:id` devolve um pedido.
- `PATCH /api/pedidos/:id` com `{ status, motivo? }` muda o estado. Aceite só as transições válidas e responda 409 nas outras.

**Arquivos existentes a alterar:**
- `src/config/app.config.ts`: adicionar `pedidos: { path, siteToken: obrigatoria('SITE_API_TOKEN') }`.
- `src/index.ts`: registrar as rotas antes do `notFoundHandler` e incluí-las no log de início.
- `.env.example`: acrescentar `SITE_API_TOKEN` e `PEDIDOS_PATH` com explicação. Não mexa no `.env` real.

## Site (Next 16)

Antes de escrever código, leia os guias em `node_modules/next/dist/docs/`. Este Next tem `cacheComponents: true`, então páginas que leem cookie ou dados do pedido precisam ser dinâmicas: use `await connection()` ou leia `cookies()` dentro de `<Suspense>`, conforme os docs.

**Variáveis de ambiente (servidor):**

| Variável | Uso |
|---|---|
| `PEDIDOS_API_URL` | Endereço do backend, ex.: `http://localhost:8080` |
| `PEDIDOS_API_TOKEN` | Igual ao `SITE_API_TOKEN` do backend |
| `PAINEL_SENHA` | Senha do painel |
| `PAINEL_SEGREDO` | Chave para assinar o cookie |

- Documente as quatro no README ou num `.env.example` do site.
- Para testar, acrescente valores de desenvolvimento ao `.env.local`, mantendo o que já existe nele.
- Sem `PEDIDOS_API_URL`, a rota responde 503 e o botão mostra "Retirada indisponível no momento, finalize pelo WhatsApp".

**Arquivos novos:**

`src/lib/retirada.ts`
- `avisoDoPedido`, `mensagemConfirmar`, `mensagemPronto`, `mensagemCancelar`, `primeiroNome`.
- Os tipos `Pedido` e `StatusPedido`.

`src/lib/pedidos-api.ts` (só servidor, `import "server-only"` se o pacote existir)
- `fetch` para o backend com o token, timeout de 8s e `cache: "no-store"`.

`app/api/retirada/route.ts`
- `POST` valida com zod, no mesmo padrão de `app/api/carrinho/route.ts`. Os preços vêm do cliente; anote no pedido que serão conferidos na loja.
- Cria o pedido no backend e devolve `{ id, codigo, aviso }`.
- Avisa a loja: `enviarParaBotConversa({ tipo: "retirada", ... })`. Acrescente `"retirada"` ao `TipoEvento`.
- Limite simples por IP: até 5 pedidos a cada 10 min, em memória, como o `deveEnviar`.

`app/pedido/[id]/page.tsx`
- Acompanhamento do cliente.
- Linha do tempo dos 4 estados, com o atual destacado.
- Itens e total.
- O aviso de dia e hora enquanto estiver `aguardando`.
- Endereço, horário e link do WhatsApp da loja.
- `robots: noindex`.
- Se o id não existir, chame `notFound()`.

`app/painel/` (todo com `noindex`, fora do sitemap; bloquear `/painel` e `/pedido` no `robots.ts`)
- **Login** (`app/painel/login/page.tsx` + Server Action):
  - Compara a senha com `PAINEL_SENHA` em tempo constante (`crypto.timingSafeEqual` sobre hashes).
  - Se bater, grava o cookie `painel` httpOnly, secure em produção, sameSite lax, por 12h. O valor é `expira.assinatura` com HMAC-SHA256 de `PAINEL_SEGREDO`.
  - Se errar a senha, espera 1s antes de responder.
- **Proteção:** toda página e toda action do painel confere o cookie; sem cookie válido, redireciona para o login. Use um helper `exigirPainel()`.
- **`app/painel/page.tsx`:**
  - Abas por estado, com a contagem de cada uma; "Aguardando" é a aba inicial e fica em destaque.
  - Cada cartão mostra código, data e hora, nome e WhatsApp do cliente, itens, total, observação e o aviso do momento do pedido.
  - Os botões mudam conforme o estado: Confirmar, Pronto para retirada, Retirado, Cancelar (com campo de motivo).
  - Cada botão chama uma Server Action que faz o `PATCH` no backend, revalida a página e abre o `wa.me` com a mensagem certa numa nova aba. Use um componente cliente que chama a action e depois `window.open(link)`; "Retirado" não abre WhatsApp.
  - Botão "Sair".
  - Atualiza sozinho a cada 60s com `router.refresh()`.
- **Visual:** mesmo estilo do site (tokens `brand`, `navy`, `tint`, `line`; `rounded-card`), bom no celular, porque a loja pode usar no telefone.

**Arquivos existentes a alterar:**

`src/components/carrinho/PaginaCarrinho.tsx`
- No resumo, acima de "Finalizar pelo WhatsApp", entra o botão **"Retirar na loja"**.
- O botão abre um bloco no próprio resumo (sem modal) com:
  - nome, WhatsApp (com máscara, use `mascararTelefone`), e-mail opcional e observação opcional;
  - o aceite: "Autorizo a Multsystems a falar comigo pelo WhatsApp sobre este pedido";
  - a prévia do aviso de dia e hora;
  - o texto "Pagamento na loja, na retirada. Preços e estoque são confirmados pela loja."
- Pré-preencha com o `cadastro` salvo, se houver.
- Depois de enviar, o bloco vira a tela de sucesso: código, aviso e botão "Acompanhar pedido".
- Esvazie o carrinho só depois do sucesso.
- Chame `evento("pedido_retirada", ...)` e `avisarCarrinhoFinalizado(cadastro, "retirada")`.
- Ajuste o tipo de `via`, se precisar, e aceite `"retirada"` em `/api/carrinho`.

`app/como-comprar/page.tsx`
- Uma linha explicando a retirada: pedido pelo site, confirmação pelo WhatsApp, aviso de pronto, pagamento na loja, só em dias úteis no horário.

## Qualidade e testes

- `npx tsc --noEmit`, ESLint (`node node_modules/eslint/bin/eslint.js src app`) e `next build` sem erros.
- Teste ponta a ponta local:
  - Suba o backend com `SITE_API_TOKEN` e `PEDIDOS_PATH` de teste definidos só no processo.
  - O site roda pelo `preview_start` com o `.env.local` de desenvolvimento.
  - Caminho a testar: criar pedido pelo carrinho, ver no painel, confirmar, marcar como pronto, marcar como retirado e conferir a página `/pedido/[id]` em cada estado.
- Teste o `avisoDoPedido` com datas fixas:
  - segunda 10h → `horario`;
  - segunda 18h → `fora-do-horario`, próximo dia "amanhã";
  - sexta 19h → próximo dia "segunda-feira";
  - sábado 10h → `fim-de-semana`;
  - domingo 22h → `fim-de-semana`.
- Teste a segurança:
  - `/painel` sem cookie redireciona;
  - backend sem token responde 401;
  - transição inválida responde 409.
- Celular a 390 px e computador sem rolagem lateral.

## Fora do escopo agora

- Envio automático pelo BotConversa.
- Feriados.
- Pagamento online.
- Login por funcionário.
- Baixa automática de estoque.
- Publicar o backend na Discloud (fica com o cliente; deixe no fim do trabalho um passo a passo de quais variáveis criar na Vercel e na Discloud).
