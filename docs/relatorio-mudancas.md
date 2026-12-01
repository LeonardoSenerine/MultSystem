# Relatório de mudanças: do redesign até hoje

**Projeto:** site da Multsystems (Itatiba/SP). **Período:** 17/11/2026 a 01/12/2026 (47 commits).
**Ponto de partida:** o site novo, em Next.js, entregue no primeiro commit (17/11/2026, 196 arquivos, cerca de 19.400 linhas). Este relatório cobre **tudo o que foi feito depois dele**.

> Estado atual: tudo está no computador (todos os commits da retirada em diante são locais, sem push) e **ainda não foi publicado**. O backend novo também não está na Discloud. O que falta para ir ao ar está em `docs/pendencias.md` e o passo a passo em `docs/publicacao.md`.

## 1. Em números

| Item | Quantidade |
|---|---|
| Commits depois do site novo | 46 |
| Arquivos criados | 92 |
| Arquivos alterados | 61 |
| Linhas acrescentadas / removidas | +10.674 / −490 |
| Páginas e rotas novas | 15 (conta, painel, pedido, meus pedidos, retirada, BotConversa e outras) |
| Verificações automáticas escritas | mais de 100 (regras de data, backend, conta, histórico, ponta a ponta no navegador) |
| Documentos de plano e guia | 7 (`docs/`) |

## 2. Linha do tempo

| Data | O que aconteceu |
|---|---|
| 17/11 | Site novo no ar em teste na Vercel; ajustes de catálogo, capa de link e desempenho |
| 18/11 | Banner dos produtos, CNPJ, Política de Trocas, WhatsApp da Total Tech, software, filtros e celular |
| 19/11 | Home mais enxuta, avaliações reais, "Sobre" refeito com ondas, menu, topos das páginas, Total Tech |
| 23/11 | Retirada na loja (primeira versão), ambiente de teste local, aviso do sábado |
| 24/11 | Dia de retirada em calendário, edição, contato, BotConversa, etapas padronizadas, histórico e "Meus pedidos" |
| 26/11 | Conta do cliente e pacote do backend para a Discloud |
| 27/11 | Dias sem atendimento (recesso), Política de Privacidade e de Cookies, resumo de pendências |

## 3. O que mudou, por assunto

### 3.1 Identidade e visual do site (17 a 19/11)

- **Home mais enxuta** (19/11): saiu a repetição dos 8 tipos de orçamento; os cartões ficaram compactos no celular.
- **Banner de `/produtos`** (18/11): pontinhos, setas em todos os destaques e visual de tela cheia.
- **Avaliações:** entraram **15 avaliações reais do Google** (5 estrelas). O carrossel passou por três ajustes (cartões compactos, sem legenda, e por fim em faixa contínua que roda sozinha e devagar, parando quando o mouse está em cima). No computador cabem 4 por linha.
- **Marcas:** logos menores e a faixa passando quase duas vezes mais rápido.
- **"Sobre" da home:** passou por uma sequência de versões até o resultado atual: a fachada real da loja, os resumos com ícone sem moldura de cartão e um **fundo de ondas feito em código (SVG)**, que não distorce e aparece também no celular (só nos dois cantos).
- **Fundo de ondas** também nas seções de "Conte o que está acontecendo" (assistência), "O que sua empresa precisa cotar?" (empresas) e canais de contato. Em Empresas, as marcas passaram a fazer parte da mesma seção, para a onda cobrir as duas.
- **Menu do topo:** entrou "Início"; saíram "Sobre" e "Como comprar" (continuam no rodapé e nos links internos).
- **Topo das páginas internas** (Orçamento, Empresas, Assistência, Contato, Sobre e Como comprar): sem o selo e sem o fio acima do título, foto mais visível à direita, elipse e brilho da marca, trilha "Início >" maior, e os pontos-chave em **etiquetas do mesmo tamanho** (três colunas iguais no computador, uma por linha no celular).
- **Desfeito a pedido:** uma reescrita dos títulos e do hero (19/11) foi revertida no mesmo dia; os títulos e o hero originais foram mantidos.

### 3.2 Correções e desempenho

- **Rolagem lateral gigante** (19/11): os textos só para leitor de tela escapavam do recorte do carrossel e esticavam a página em cerca de 4.400 px. Corrigido, com conferência em sete larguras e cinco páginas.
- Catálogo não guarda mais lista vazia quando a API falha; capas do banner não dependem do disco; endereço do site usa o do próprio projeto na Vercel; conferência de fotos saiu da visita e passou para a publicação.
- **Filtros** do catálogo sem recarga, sem pulos e mais rápidos (18/11); preço e botão de finalizar mais à vista no celular, e aviso de "última unidade".

### 3.3 Conteúdo e regras da loja

- **CNPJ** no site e nova página **Política de Trocas e Devoluções** (18/11).
- **WhatsApp da Total Tech** (11) 99595-6716 em todo o site.
- **Software e licenças** passaram a aparecer (7 produtos).
- **Assistência técnica:** o site deixa claro que o serviço é da **Total Tech**, empresa parceira, e que a Multsystems não faz conserto. Mudou o título, o texto, os botões, o aviso ao lado do formulário, as perguntas frequentes e a seção azul da home.
- **Parcelamento:** até 3x sem juros com **parcela mínima de R$ 30** (R$ 90 sai em 3x de R$ 30; R$ 80, em 2x de R$ 40; abaixo de R$ 60, à vista). Vale nos cartões, na página do produto, no carrinho e nas perguntas frequentes.
- **Horário de sábado:** o horário de sábado some sozinho do site a partir de 13/12 (a loja deixa de abrir aos sábados em 14/12). Vale no topo, rodapé, contato, menu do celular, "Aberto agora", dados para o Google e política de trocas.
- **Aviso no celular:** a cada visita aparece uma vez um aviso de que a loja não abre mais aos sábados e que o site segue com retirada e canais de contato (some sozinho depois de 31/12).
- **Dias sem atendimento** (27/11): lista única com o **recesso de 24/12/2026 a 03/01/2027** (confirmado por vocês; volta em 04/01) e os feriados nacionais de 2027. O calendário de retirada pula esses dias, os avisos dizem quando a loja volta, e o "Aberto agora" mostra "Fechado hoje (recesso de fim de ano)". O quadro de horários avisa o recesso com 14 dias de antecedência.

### 3.4 Retirada na loja (23 a 27/11)

Sistema novo, do carrinho à entrega, sem pagamento online (paga-se na loja):

1. **Pedido pelo carrinho:** nome, WhatsApp, e-mail e observação opcionais, com o aviso de dia e hora (no horário, fora do horário, fim de semana ou loja fechada).
2. **Dia da retirada:** "Próximo dia útil" já marcado ou "Escolher outro dia", que abre um **modal em calendário** (gaveta no celular, caixa no computador), com 10 dias úteis.
3. **Acompanhamento do cliente** (`/pedido/[id]`): cartão de estado com cor e ícone, linha do tempo, itens, "Onde retirar", botão "Falar com a loja", e atualização automática. No celular há uma barra fixa embaixo.
4. **Edição do pedido** pelo cliente (com os 4 últimos dígitos do WhatsApp) e pela loja, antes de ficar pronto. As mudanças aparecem em tópicos no histórico.
5. **Painel da loja** (`/painel`, com senha): abas por etapa, retiradas de hoje, etiquetas "hoje", "amanhã" e "atrasado", busca por código, nome ou telefone, filtro de período e agrupamento por dia nos pedidos retirados e cancelados.
6. **Mensagens ao cliente** em cada etapa (confirmado, pronto e cancelado) **pelo BotConversa**, com o WhatsApp pessoal de quem clicou como reserva se o bot falhar.
7. **Etapas padronizadas** em toda parte: Recebido, Confirmado (em separação), Pronto, Retirado e Cancelado, com o mesmo nome, cor e ícone para o cliente e para a loja.
8. **Histórico:** o mesmo componente na página do cliente e no painel; **"Meus pedidos"** (`/meus-pedidos`) lista os pedidos feitos naquele aparelho, sem login.

### 3.5 Conta do cliente (26/11)

- Cadastro com **WhatsApp e senha** (6 ou mais caracteres), conectada por 30 dias, com "Alterar senha".
- **Sem código por WhatsApp.** Quem esquece a senha tem dois caminhos, ambos sem custo e a qualquer hora: o **código de recuperação** (mostrado uma vez no cadastro) ou a **confirmação automática** pelo BotConversa, enviando uma mensagem do próprio número. Se o bot estiver desligado, a loja aprova no painel (`/painel/contas`).
- Os pedidos ficam ligados à conta; os pedidos antigos do mesmo número só aparecem depois de uma verificação pela loja ou pelo bot.
- Proteções mínimas, invisíveis ao cliente: senha guardada embaralhada, limite de tentativas e sessão que cai quando a senha muda.

### 3.6 Política de Privacidade e de Cookies (27/11)

Atualizadas para cobrir pedidos de retirada, conta, mensagens, novos fornecedores (BotConversa, Vercel, Discloud), prazos e o direito de excluir a conta; a de Cookies ganhou o cookie de login e as novas chaves do navegador.

### 3.7 Backend (pasta fora do git) e publicação

- Novos: **pedidos**, **contas** e **cópia de segurança diária** (últimas 30), com rotas só para o administrador para baixar e restaurar.
- **Pacote pronto para a Discloud** (`empacotar-discloud.ps1`): zip de 227 KB, `discloud.config` e `.env` de produção gerados, sem as 4.700 cópias antigas do CSV. Testado do zero em modo produção (14 verificações).
- **Script do computador** (`baixar-backup.ps1`) para baixar e restaurar pedidos e contas.
- **Guia completo** de publicação: conta da Discloud, variáveis da Vercel, BotConversa, DNS na Locaweb sem mexer no e-mail, e como voltar atrás.

### 3.8 Ambiente de teste e qualidade

- **`teste-local`**: com um comando sobe o backend de teste e o site, com pedidos de exemplo em cada etapa.
- Testes de regras (datas, mensagens, busca, conta), do backend, e de ponta a ponta no navegador em 360, 390 e 1440 px sem rolagem lateral.
- Toda mudança passou por TypeScript, ESLint e build antes de entrar no commit.

### 3.9 Materiais de divulgação

Duas artes no formato de post (1080 × 1350 px), no estilo do aviso de recesso, em `Imagens Site\artes`: **"Horário de agendamento"** e **"Novo horário: sábado fechado a partir de 14/12"**, cada uma com a versão editável em HTML.

## 4. Decisões tomadas e desfeitas

- **Mantido a pedido:** o preço "de/por" (15% OFF), o hero e os títulos originais (a reescrita foi desfeita), e a avaliação técnica sempre descrita como paga.
- **Escolhas do cliente:** avisos pelo BotConversa com WhatsApp de reserva, pedidos guardados no backend da Discloud, pagamento na loja, painel com senha única, conta sem código e com recuperação sem custo.
- **Hospedagem:** a hospedagem compartilhada da Locaweb não roda o site; a Locaweb continua com DNS e e-mail, e o site fica na Vercel.

## 5. O que ainda não está concluído

Resumo; o detalhe completo está em `docs/pendencias.md`.

- **Publicação:** push dos commits, backend na Discloud, variáveis na Vercel, fluxos do BotConversa e DNS. **O domínio vence em 17/12/2026.**
- **Segurança:** mover os limites de tentativa para o backend, o servidor conferir os preços do pedido no catálogo e criar o botão "Excluir conta" no painel.
- **Decisões da loja:** Carnaval, Corpus Christi e feriados de Itatiba; prazo de guarda dos pedidos e revisão jurídica da política de privacidade; valor da avaliação técnica; dados e fotos reais.
- **Testes:** celular de verdade, "Carregar mais" no painel e abertura real do WhatsApp a partir do painel.
