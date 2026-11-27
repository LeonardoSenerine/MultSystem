# Multsystems: resumo geral e o que falta (27/11/2026)

Documento para passar a outra pessoa ou ferramenta. Está tudo no repositório `C:\Users\tecnico1\Desktop\Projeto-site` (branch `main`) e no backend em `C:\Users\tecnico1\Desktop\Backend Multsystems` (pasta que **não** é git).

## 1. O projeto em uma página

- **Site:** Next.js 16.4.6 (Turbopack, `cacheComponents: true`), React 19, Tailwind 4, TypeScript. Publica na **Vercel** (projeto `multsystems`, repositório `github.com/LeonardoSenerine/MultSystem`). Antes de mexer em rotas, páginas ou cache, ler `node_modules/next/dist/docs/` (esta versão tem mudanças).
- **Backend:** Express + TypeScript (`node --import tsx src/index.ts`) na **Discloud**. Serve o catálogo (CSV de produtos), os **pedidos de retirada** e as **contas dos clientes** (arquivos JSON).
- **DNS e e-mail do domínio:** Locaweb (hospedagem compartilhada, que **não roda Node**; só DNS, e-mail e o site antigo). Domínio `multsystems.com.br`, **vence em 17/12/2026**.
- **BotConversa:** recebe avisos do site e envia mensagens por WhatsApp; fluxos a criar (seção 4).
- **Loja:** Multsystems (informática, Itatiba/SP, desde 1995, foco B2B). A assistência técnica é da **Total Tech** (empresa parceira, separada). Horário: seg a sex 8h às 17h30; **sábado 9h às 12h só até 12/12/2026**.

### O que já está feito e funcionando (localmente)

- Site completo: home, produtos/catálogo, categorias, produto, carrinho, favoritos, orçamento (8 tipos), empresas, assistência (Total Tech), contato, sobre, como comprar, políticas (privacidade, cookies, trocas), SEO, cookies.
- **Retirada na loja:** pedido pelo carrinho, escolha do dia em calendário (modal), edição do pedido (cliente e loja), página `/pedido/[id]`, painel da loja `/painel` (senha única), mensagens por etapa (confirmado, pronto, cancelado) via BotConversa com reserva pelo WhatsApp pessoal, histórico do pedido, "Meus pedidos" (`/meus-pedidos`), busca e período no painel.
- **Conta do cliente** (sem código por WhatsApp): cadastro com WhatsApp + senha (6+), código de recuperação, confirmação automática de troca de senha pelo BotConversa (`/api/botconversa/entrada`), aprovação pelo painel (`/painel/contas`), pedidos ligados à conta.
- **Regras de datas:** pedido só em dia útil, janela de 10 dias úteis, recesso de fim de ano e feriados em `src/data/dias-sem-atendimento.ts`; sábado some do site sozinho em 13/12/2026; aviso do sábado no celular (até 31/12).
- Parcelamento: até 3x sem juros, parcela mínima R$ 30 (`parcelamento()` em `src/lib/formato.ts`).
- **Backend pronto para publicar:** pacote `Backend Multsystems\pacote-discloud\multsystems-api.zip` (gerado por `empacotar-discloud.ps1`), backup diário e rotas de backup, script `scripts\baixar-backup.ps1`.
- Testes feitos: tsc, ESLint, build, testes de regras puras, de backend, ponta a ponta no navegador (Chrome sem janela), layout 360/390/1440 px sem rolagem lateral.
- Passo a passo de publicação: **`docs/publicacao.md`**. Planos de cada parte em `docs/plano-*.md`.

## 2. Nada foi publicado ainda

- **11 commits locais não enviados** (`git rev-list origin/main..HEAD`). O usuário faz o push sozinho (digita o login do GitHub): `"%LOCALAPPDATA%\Programs\MinGit\cmd\git.exe" -C "C:\Users\tecnico1\Desktop\Projeto-site" push`.
- O backend novo **não está na Discloud**. A Vercel publica a `main` sozinha ao receber o push: crie as variáveis ANTES do push (seção 3).
- 4 fotos soltas na raiz do projeto (`Piscina-e-Floresta-Ecologie-...jpg`, etc.) **não são do site**: não foram commitadas; apagar ou mover.

## 3. Ordem sugerida para colocar no ar

1. **Renovar o domínio** (Registro.br) antes de 17/12/2026.
2. **Conta da empresa na Discloud** e envio do `multsystems-api.zip` (endereço `https://multsystemsapi.discloud.app`, ID `multsystemsapi`; pode mudar com `-Id` ao rodar o script). Conferir `/api/health` e `/api/produtos`.
3. **Testar se os dados sobrevivem a um novo envio** na Discloud (pedidos e contas ficam em arquivos). Se forem apagados, usar `scripts\baixar-backup.ps1` antes de cada envio e restaurar depois.
4. **Vercel → variáveis** (Production e Preview), valores no arquivo `SEGREDOS-NAO-COMPARTILHAR.txt` gerado ao lado do zip (guardar em gerenciador de senhas e apagar):
   `PEDIDOS_API_URL`, `PEDIDOS_API_TOKEN` (igual ao `SITE_API_TOKEN` do backend), `PAINEL_SENHA`, `PAINEL_SEGREDO`, `CONTA_SEGREDO`, `BOTCONVERSA_ENTRADA_TOKEN`, `CATALOGO_API_URL` (novo endereço). Já existentes: `BOTCONVERSA_WEBHOOK_URL`, números de WhatsApp, `NEXT_PUBLIC_GA_ID` (opcional). Depois do DNS: `NEXT_PUBLIC_SITE_URL=https://multsystems.com.br`.
5. **Push** (publica a `main`) e testar em `multsystems.vercel.app`: retirada, painel, conta, catálogo.
6. **csv-watcher-cli** (envio do CSV de produtos da loja) passa a apontar para o endereço novo (login de administrador reaproveitado do `.env` antigo); testar um envio.
7. **DNS na Locaweb:** alterar só o A do domínio e o CNAME do `www` para os valores que a Vercel mostrar. **Não mexer em MX/SPF** (e-mail da loja). Anotar valores antigos; TTL baixo antes.
8. Só depois de alguns dias estáveis: desligar o app antigo da Discloud (`multsystems.discloud.app`) e a hospedagem do site antigo na Locaweb.

## 4. BotConversa (fora do código, feito na plataforma)

- **Avisos ao cliente** (confirmado, pronto, cancelado): o site envia um webhook; o fluxo deve mandar o campo `mensagem` ao cliente. Pela API oficial do WhatsApp, fora da janela de 24 h pode exigir modelo aprovado. Se falhar, o painel mostra "Enviar pelo WhatsApp" como reserva.
- **Confirmações de conta:** fluxo com palavra-chave "Confirmar troca de senha" e "Confirmar minha conta" que chama `POST https://<site>/api/botconversa/entrada?token=<BOTCONVERSA_ENTRADA_TOKEN>` com telefone e mensagem e devolve o campo `resposta` ao cliente (passo a passo no `README.md`).
- **Fluxo "Assistência técnica" do bot:** hoje cai em "Falar com atendente" (geral). Deve levar direto à Total Tech: botão com `https://wa.me/5511995956716?text=Ol%C3%A1!%20Vim%20pelo%20WhatsApp%20da%20Multsystems%20e%20preciso%20de%20assist%C3%AAncia%20t%C3%A9cnica.` e texto dizendo que a assistência é da Total Tech (empresa parceira) e que a avaliação é paga. Retirar o laço "Como te ajudo agora?" nesse ramo.
- Confirmar no plano do BotConversa que responder a conversa iniciada pelo cliente não tem cobrança à parte.

## 5. Pendências de código (ordem de importância)

1. **Limites de tentativa no backend.** Hoje ficam na memória do servidor da Vercel (`src/lib/limite.ts`), que roda em várias instâncias: fraco contra tentativa de adivinhar senha. Mover para o backend (Discloud, processo único), mantendo o mesmo comportamento: login 5 erros/número e 20/IP a cada 15 min, cadastro 5/IP/hora, pedidos de troca 3/número/dia, retirada 5/IP/10 min, BotConversa 10/número/15 min, "meus pedidos" 20/IP/10 min.
2. **Preços do pedido.** `/api/retirada` aceita o preço enviado pelo carrinho (`app/api/retirada/route.ts`). O servidor deveria buscar o preço no catálogo pelo código e usar o dele; opcionalmente checar estoque. Hoje o painel só avisa "conferir preço e estoque".
3. **Botão "Excluir conta" no painel.** A Política de Privacidade promete exclusão a pedido; hoje seria manual no `contas.json`. Backend: `DELETE` da conta e remoção do `contaId` dos pedidos; site: ação no painel com confirmação.
4. **Testes que faltaram:** celular de verdade (os testes foram em janelas simuladas), clique em "Carregar mais" no painel, 409 por interface no painel, abertura real do WhatsApp a partir do painel, `/api/retirada` sem `PEDIDOS_API_URL` (503) por execução, página do pedido em 768 px.
5. Notificação de pedido novo para a loja depende do fluxo do BotConversa; sem ele, a loja só vê no painel (sem aviso sonoro/e-mail).
6. Painel com senha única (sem registro de quem confirmou).
7. Envio do formulário de orçamento por e-mail (hoje vai para o log) e baixa de estoque são fora do escopo atual.

## 6. Pendências que dependem de decisões ou dados da Multsystems

- **Datas de fechamento:** recesso 24/12/2026 a 03/01/2027 **confirmado** (volta em 04/01). Falta decidir **Carnaval (08 e 09/02/2027)**, **Corpus Christi (27/05/2027)** e os **feriados municipais de Itatiba** (acrescentar em `src/data/dias-sem-atendimento.ts`).
- **Política de Privacidade (versão de 27/11/2026):** definir prazo de guarda dos pedidos (hoje "o tempo necessário"), indicar encarregado/canal, **razão social** (o CNPJ 62.115.431/0001-50 já consta; titular público "Multsystems Informática Ltda", confirmar) e **revisão jurídica**.
- **Avaliação técnica da Total Tech é PAGA:** informar o valor (ainda não há). Nunca escrever "grátis" nem "sem compromisso" sobre ela. Confirmar se a Total Tech conserta **impressoras** (o texto do bot cita; o site só cita notebook, computador de mesa e nobreak).
- **Dados reais da loja** (README, seção "O que ainda depende da Multsystems", pode estar parcialmente desatualizada): números de WhatsApp, endereço com CEP, avaliações reais autorizadas, respostas do FAQ, história da empresa, fotos próprias (fachada em alta, bancada da Total Tech, equipe), logo em vetor, links de Mercado Livre e Instagram.
- **CSV de preços:** conferir o arredondamento dos preços e se `preco_original` é de fato o preço no cartão (o site mostra "15% OFF"; **decisão do cliente: manter como está, não reabrir**); decidir se produtos "VENCIDO" aparecem.
- **Plano da Vercel:** o plano gratuito é para uso não comercial (conferir os termos); loja comercial deve usar plano pago. Se o custo pesar, alternativa é um VPS (Locaweb ou outro) rodando site e backend juntos; a hospedagem **compartilhada** da Locaweb **não** serve (não roda Node).
- **Confirmar com quem mantém o site atual** o uso da API do catálogo e o desligamento do app antigo.

## 7. Datas importantes

- **12/12/2026:** último sábado de atendimento (9h às 12h). **13/12:** o sábado some sozinho dos textos e do "Aberto agora". **14/12:** loja fecha aos sábados (aviso no celular até 31/12).
- **17/12/2026:** vence o domínio `multsystems.com.br`.
- **24/12/2026 a 03/01/2027:** recesso; volta em 04/01. O site já pula esses dias no calendário de retirada e avisa o recesso a partir de 10/12.

## 8. Regras e preferências do usuário (não reabrir)

- O usuário **faz o push** e digita as credenciais do GitHub; não fazer push nem deploy sem ele.
- Manter o preço "de/por" (15% OFF) como está.
- Nunca chamar a avaliação técnica de grátis/sem compromisso.
- Elementos e botões do **mesmo tamanho e alinhados**; tudo bom no celular, sem rolagem lateral; textos em português do Brasil, **sem travessão**.
- Trabalho grande: planejar em `docs/plano-*.md` e executar; validar com tsc, ESLint, build e testes no navegador.

## 9. Como rodar e testar (Windows, PowerShell 5.1, sem administrador)

- Node portátil: `$env:PATH = "$env:LOCALAPPDATA\Programs\node-v26.13.1-win-x64;$env:PATH"`; git: `%LOCALAPPDATA%\Programs\MinGit\cmd\git.exe`.
- Verificações: `node node_modules/typescript/bin/tsc --noEmit`, `node node_modules/eslint/bin/eslint.js src app proxy.ts scripts`, `node node_modules/next/dist/bin/next build`.
- **Ambiente local completo** (site 3000 + backend de teste 8080 + pedidos de exemplo): na pasta do projeto, `teste-local` (`-Exemplos`, `-Limpar`, `-Parar`). Usa as variáveis de desenvolvimento do `.env.local` (a senha do painel local é a `PAINEL_SENHA` dele). Detalhes no `README.md`.
- Testes de funções com atalhos `@/`: `node .teste-local\backend\node_modules\tsx\dist\cli.mjs <arquivo.ts>`.
- Backup/restauração dos dados em produção: `scripts\baixar-backup.ps1` (ver `docs/publicacao.md`, seção 6).

## 10. Mapa rápido dos arquivos

- Retirada: `src/lib/retirada.ts` (regras de data, etapas `ETAPAS`, mensagens), `src/data/dias-sem-atendimento.ts`, `src/data/horario-loja.ts`, `app/api/retirada/route.ts`, `app/pedido/[id]/`, `app/painel/`, `src/components/{carrinho,pedido,painel,meus-pedidos}/`, `src/lib/{pedidos-api,painel-auth,painel-actions}.ts`.
- Conta: `src/lib/conta-*.ts`, `src/lib/contas-api.ts`, `app/conta/`, `app/painel/contas/`, `app/api/botconversa/entrada/route.ts`, `src/components/conta/`.
- Backend (`Backend Multsystems/src`): `services/{pedidoService,contaService,backupDados}.ts`, `routes/{pedidosRoutes,contasRoutes,backupRoutes}.ts`, `index.ts`, `config/app.config.ts`.
- Documentação: `README.md`, `docs/publicacao.md`, `docs/plano-retirada.md`, `docs/plano-retirada-dia.md`, `docs/plano-historico.md`, `docs/plano-conta-cliente.md`, `BRIEFING.md`.
