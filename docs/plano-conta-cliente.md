# Plano: conta simples do cliente (WhatsApp + senha, sem código)

Planejado em 24/11/2026. O cliente decidiu:

- **Sem código por WhatsApp:** nada de API do WhatsApp ou do BotConversa para verificação.
- **Cadastro simples:** nome, WhatsApp, senha de **6 ou mais caracteres** e confirmação. Nenhuma outra regra de senha.
- **Senha esquecida ou troca:** é feita pelo site, sem código enviado pela loja. Há dois caminhos sem custo, que funcionam a qualquer hora (decisão de 24/11/2026):
  - o **código de recuperação**, mostrado no cadastro;
  - a **confirmação automática pelo BotConversa**: o cliente manda uma mensagem do próprio número.
  - Se o bot estiver desligado, a loja aprova pelo painel.
- **Objetivo:** que os pedidos não se percam quando a pessoa limpa os dados do navegador.

Esta etapa vem **depois** do `docs/plano-historico.md`, que cria o "Meus pedidos" local, e aproveita a página `/meus-pedidos` dele.

## Proteções mínimas (combinadas, invisíveis para o cliente)

- **Senha:** guarde só o hash, com `crypto.scrypt` e sal aleatório por senha, comparando em tempo constante. Nunca grave nem registre no log a senha em texto.
- **Limites de tentativa:**
  - login: 5 erros por número a cada 15 min e 20 por IP a cada 15 min, com 1 s de espera a cada erro;
  - cadastro: 5 por IP a cada hora;
  - pedido de troca: 3 por número por dia.
  - Os contadores ficam no processo do backend na Discloud. Um reinício do processo zera as janelas em andamento.
- **Sessão:** cookie `conta` httpOnly, assinado com HMAC (`CONTA_SEGREDO`), válido por 30 dias, no mesmo modelo do `painel-auth.ts`. Ele leva o id da conta e a `versaoSenha`. Trocar a senha incrementa a versão e derruba as sessões antigas.
- **Número já cadastrado:** quem tenta criar outra conta com ele vê "Já existe uma conta com este WhatsApp", com os botões "Entrar" e "Esqueci a senha".

## O problema do número de outra pessoa (sem código não dá para provar que o número é dela)

- **O que a conta vê desde o início:**
  - os pedidos feitos **com ela conectada**: o pedido grava `contaId`;
  - os pedidos que ela **já tinha neste aparelho** (o `localStorage` do "Meus pedidos"): no primeiro login, eles são enviados e ligados à conta, só se o WhatsApp do pedido for o mesmo da conta.
- **Pedidos antigos daquele número** (feitos sem conta e em outro aparelho): só aparecem depois que a conta for **verificada pela loja**. O botão "Trazer meus pedidos antigos" cria um pedido de verificação e abre o WhatsApp da loja com a mensagem "Olá! Quero confirmar a minha conta no site (WhatsApp {número}).". A loja vê que a mensagem veio do mesmo número e clica em "Confirmar conta" no painel. A partir daí a conta vê todos os pedidos daquele número.
- **Conta verificada:** fica marcada (`verificadaEm`) e não precisa repetir.

## Fluxos

1. **Criar conta** (`/conta/criar`):
   - campos nome, WhatsApp (com máscara), senha e confirmar senha, com os erros no padrão do site;
   - o aceite "Li a Política de Privacidade";
   - o botão "Criar conta".
   - Depois disso, a pessoa já fica conectada e vai para `/meus-pedidos`.
2. **Entrar** (`/conta/entrar`):
   - WhatsApp e senha, com "Entrar";
   - os links "Esqueci a senha" e "Criar conta".
   - Errou: "WhatsApp ou senha incorretos.", sem dizer qual dos dois.
3. **Minha conta** (`/conta`, só conectado):
   - nome e WhatsApp, com a etiqueta "Verificada" ou o botão "Trazer meus pedidos antigos";
   - "Alterar senha": senha atual, nova e confirmar. A troca vale **na hora**, porque a pessoa sabe a senha atual;
   - "Sair".
4. **Esqueci a senha** (`/conta/esqueci`). Há **dois caminhos**, decididos pelo cliente em 24/11/2026: o "jeito 1" e o "jeito 2". Nenhum tem custo adicional e os dois funcionam no fim de semana.
   - **Caminho A: código de recuperação (jeito 2), sozinho e na hora.**
     - Campos: WhatsApp, código de recuperação, nova senha e confirmar.
     - Se o código confere com o do número, a senha nova vale na hora, a `versaoSenha` sobe e **um código novo** é gerado e mostrado uma vez, com o mesmo tratamento do cadastro.
     - Errou: "WhatsApp ou código de recuperação incorretos.", com limite de 5 erros por número a cada 15 min.
   - **Caminho B: confirmação pelo WhatsApp (jeito 1), para quem não tem o código.**
     - Campos: WhatsApp, nova senha e confirmar.
     - Ao enviar, cria um **pedido de troca pendente**, com o hash da senha nova guardado à parte e um **número curto do pedido**, `T-4821` (4 dígitos aleatórios, único entre os pendentes).
     - A tela diz: "Para confirmar, envie a mensagem abaixo para a loja pelo WhatsApp, **a partir deste número**. A confirmação é automática, a qualquer hora." O botão verde abre `wa.me` da loja com a mensagem **"Confirmar troca de senha T-4821"**.
     - O BotConversa recebe, chama o site e o site aprova na hora (veja "Confirmação automática pelo BotConversa").
     - Se o BotConversa estiver desligado ou o fluxo não existir, o pedido fica no painel e a loja aprova manualmente, conferindo o número (seção 5).
     - A senha antiga continua valendo até a confirmação. O pedido expira em 48 h.
   - **Número sem conta:** nos dois caminhos, a tela é a mesma, para não revelar quem tem conta, mas nada é criado nem trocado.

## Código de recuperação (jeito 2)

- **Formato:** `MULT-XXXX-XXXX`, com 8 caracteres aleatórios de um alfabeto sem confusão (sem 0/O, 1/I/L), gerados com `crypto.randomInt`.
- **Guardado só como hash** (scrypt, como a senha) em `recuperacaoHash`.
- **Quando é mostrado:** **uma vez**, logo depois de criar a conta e sempre que for usado ou trocado. A tela de destaque tem:
  - o código grande;
  - os botões "Copiar" e "Baixar (.txt)", e "Já guardei" para continuar;
  - o aviso: "Guarde este código. Com ele você troca a senha sozinho, a qualquer hora. Ele não aparece de novo."
- **Em "Minha conta":**
  - "Gerar novo código de recuperação": pede a senha atual, mostra o novo uma vez e invalida o anterior;
  - a linha "Código de recuperação: criado em 24/11/2026".
- Aceite o código sem diferença de maiúsculas e com ou sem os hífens.

## Confirmação automática pelo BotConversa (jeito 1)

- **Por que serve de prova:** a mensagem chega do número do cliente, e o WhatsApp garante o remetente. Não há envio pago: o cliente inicia a conversa e a resposta do bot sai dentro da janela de atendimento, que pela regra atual da Meta não é cobrada. O README pede ao cliente para confirmar isso no plano do BotConversa.
- **Rota de entrada** `POST /api/botconversa/entrada` no site:
  - aceita só com o segredo `BOTCONVERSA_ENTRADA_TOKEN`, no cabeçalho `X-Token` ou em `?token=`, comparado em tempo constante; sem ele, 401;
  - o corpo vem do fluxo do BotConversa: `{ telefone, mensagem }`;
  - o site procura na mensagem um pedido `T-\d{4}` (troca de senha) ou `V-\d{4}` (verificação da conta, ver abaixo);
  - confere que **o número que enviou é o mesmo da conta do pedido**, depois de normalizar com `normalizarTelefone`, e que o pedido está pendente e não expirou;
  - se tudo confere, aprova (a senha nova vale, a `versaoSenha` sobe e a conta fica verificada) ou verifica a conta;
  - **responde em JSON** `{ ok, resposta }`, para o fluxo do BotConversa mandar o texto `resposta` ao cliente:
    - certo: "Pronto! Sua nova senha já vale. Entre no site com ela.";
    - número diferente: "Esta mensagem precisa ser enviada do WhatsApp cadastrado na conta.";
    - expirado ou inexistente: "Não encontramos esse pedido. Peça a troca de novo no site.";
  - limite de 10 chamadas por número a cada 15 min;
  - registra no log, **sem** a mensagem inteira e sem nenhuma senha.
- **Verificação da conta (pedidos antigos):** o mesmo mecanismo. "Trazer meus pedidos antigos" gera `V-1234`, e o botão abre o WhatsApp com "Confirmar minha conta V-1234". Ao confirmar, a conta fica verificada na hora.
- **README:** passo a passo no BotConversa:
  1. fluxo com gatilho de palavra-chave ("Confirmar troca de senha", "Confirmar minha conta");
  2. ação de requisição HTTP (webhook) `POST` para `https://<site>/api/botconversa/entrada?token=...`, com o telefone do contato e a última mensagem;
  3. enviar ao contato o campo `resposta` da resposta.
  - Variáveis novas: `BOTCONVERSA_ENTRADA_TOKEN` (Vercel) e `CONTA_SEGREDO`.
- **Teste local:** o agente simula o BotConversa chamando a rota com `curl`/`fetch`. Não precisa do BotConversa de verdade.
5. **Na loja (painel):** uma nova aba ou seção **"Contas"**, com contador.
   - **Pedidos de troca de senha** e **pedidos de verificação** pendentes, cada um com o número, o nome, quando foi pedido e os botões "Aprovar" e "Recusar".
   - "Aprovar troca": a senha pendente passa a valer, a `versaoSenha` sobe e a conta fica **verificada**, porque a pessoa falou do próprio número.
   - "Confirmar conta": a conta fica verificada.
   - O botão "Abrir conversa" abre o WhatsApp do cliente pela reserva manual, como nos pedidos.
   - Uma busca simples de contas por número ou nome, para a loja ajudar quem ligar.

## Onde guardar

No **backend** (Discloud), como os pedidos. A pasta **não é git**: faça backup antes de editar.

- `src/services/contaService.ts`: arquivo `contas.json` (`CONTAS_PATH`, padrão `./dados/contas.json`), com a mesma gravação atômica e a mesma fila de escrita do `pedidoService`.
  - A conta é `{ id, nome, whatsapp (só dígitos, com 55), senhaHash, versaoSenha, recuperacaoHash, recuperacaoCriadaEm, criadaEm, verificadaEm?, trocaPendente?: { numero: "T-4821", senhaHash, pedidaEm }, verificacaoPendente?: { numero: "V-1234", pedidaEm } }`.
  - O hash é calculado **no site**. O backend só guarda e compara o que recebe, então a senha em texto nunca sai do servidor do Next.
- `src/routes/contasRoutes.ts`, com o mesmo `X-Site-Token`. Rotas:
  - criar;
  - buscar por número;
  - buscar por id;
  - atualizar a senha (com a versão);
  - criar e listar pedidos de troca e de verificação;
  - aprovar e recusar;
  - ligar pedidos à conta.
- **Pedidos:** acrescente `contaId?` no `pedidoService`, gravado no POST, e a listagem por `contaId` e por número (só para conta verificada; o site decide).

## Site

- `src/lib/conta-auth.ts`: hash, comparação, cookie, `contaAtual()` e `exigirConta()`. O modelo é o `painel-auth.ts`, sem misturar com ele.
- Server Actions em `src/lib/conta-actions.ts`.
- Páginas `app/conta/*`, todas com `noindex` e bloqueadas no `robots.ts`.
- **`/meus-pedidos`:**
  - **conectado:** mostra os pedidos da conta, vindos do servidor, mais os do aparelho que ainda não foram ligados;
  - **desconectado:** continua como o plano do histórico definiu, com o convite "Crie uma conta para não perder seus pedidos se limpar o navegador".
- **Carrinho:** conectado, o bloco "Retirar na loja" já vem com nome e WhatsApp da conta (só leitura, com "Não é você? Sair") e o pedido sai com `contaId`.
- **Topo e menu:**
  - no menu do celular, "Entrar" ou "Minha conta";
  - no computador, um ícone de pessoa ao lado dos favoritos e do carrinho (`IconesConta`), que abre `/conta` ou `/conta/entrar`.
  - Os ícones mantêm o mesmo tamanho e o mesmo alinhamento dos existentes.
- **Variáveis novas:** `CONTA_SEGREDO` e `BOTCONVERSA_ENTRADA_TOKEN`, no `.env.example`, no README e no `.env.local` de teste.

## Testes obrigatórios

- **Funções puras:** hash e comparação, cookie (assinatura, validade e versão), normalização do número, regras de senha (6+ e confirmação igual).
- **Ponta a ponta** com `teste-local`:
  - criar conta e cair conectado;
  - sair e entrar;
  - senha errada e o limite de tentativas;
  - número duplicado;
  - alterar senha: a sessão antiga cai em outro navegador;
  - esqueci a senha:
    - pelo **código de recuperação**: a nova senha vale na hora e um código novo é mostrado; o código velho deixa de valer; código errado é recusado e há limite de tentativas;
    - pelo **BotConversa simulado**: chamar `/api/botconversa/entrada` com o número certo e `T-xxxx` aprova; com outro número recusa; sem token dá 401; pedido expirado é recusado;
    - pelo **painel** (bot desligado): a senha antiga continua valendo, a loja aprova e a nova passa a valer;
  - recusar;
  - pedido feito conectado aparece em "Meus pedidos" num navegador limpo, depois de entrar;
  - pedidos antigos do número só aparecem depois de "Confirmar conta".
- **Segurança:**
  - `contas.json` não tem senha em texto;
  - as rotas do backend sem token respondem 401;
  - as páginas `/conta` exigem login;
  - nenhuma resposta do site devolve `senhaHash`.
- **Layout:** 360, 390 e 1440 px sem rolagem lateral, com campos e botões do mesmo tamanho e alinhados, e capturas no relatório.

## Fora do escopo

- Código por WhatsApp ou e-mail.
- Login social.
- Excluir a conta pelo site: por enquanto o cliente pede à loja, que apaga no `contas.json`. Isso fica anotado como TODO, por causa da LGPD.
