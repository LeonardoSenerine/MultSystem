# Relatório de mudanças desde o redesign

**Data do relatório:** 27/11/2026  
**Repositório:** `LeonardoSenerine/MultSystem`, branch `main`  
**Início do escopo:** `4ef6016` (17/11/2026), primeiro commit do site Multsystems  
**HEAD do histórico commitado:** `c77b66c` (27/11/2026)

## Resumo executivo

O redesign começou como um novo site de comércio para a Multsystems e evoluiu para incluir catálogo e compra, páginas institucionais, retirada na loja, painel operacional, histórico de pedidos, contas de clientes e preparação de publicação.

O commit inicial criou o site com 196 arquivos. Depois dele, até o HEAD acima, o histórico registra mais 154 arquivos alterados, com 10.674 linhas adicionadas e 490 removidas. A base remota atual é `origin/main` em `35e3d93`; a branch local tem **12 commits à frente**, ainda sem push.

Este relatório separa o histórico commitado das alterações atuais ainda não commitadas e das mudanças feitas no backend, que fica em `C:\Users\tecnico1\Desktop\Backend Multsystems`, fora deste repositório Git.

## 1. Site e experiência de compra

- Criada a nova aplicação Next.js com identidade visual da Multsystems, layout responsivo e páginas de início, produtos, categorias, produto, carrinho, favoritos, orçamento, empresas, assistência, contato, sobre, como comprar e políticas.
- Implementados catálogo conectado à API/CSV, departamentos, reconhecimento de marcas, busca, filtros, ordenação, paginação, sugestões de produtos e tratamento de produtos sem foto.
- Adicionados carrinho, listas de compra salvas, repetição de pedidos, formulário de orçamento, promoções, formulário de contato e formulário de assistência.
- Adicionados eventos do funil, integração opcional com Google Analytics, consentimento de cookies, metadados, sitemap, robots, imagens sociais e ajustes de configuração para Vercel.
- Refinados navegação, cabeçalhos, ondas e fundos, carrossel de avaliações, cards, seletores e disposição dos elementos em telas pequenas.
- Corrigidos problemas de rolagem horizontal e alinhamento; mantidos botões e quadros visualmente consistentes.
- Separada a assistência técnica da Multsystems: o serviço é prestado pela Total Tech, com contato próprio.
- Atualizados horários e avisos para o encerramento do atendimento aos sábados em dezembro de 2026.

## 2. Retirada na loja e operação de pedidos

- Implementado o fluxo de retirada pelo carrinho, com escolha de data, calendário de dias disponíveis, regras de antecedência e mensagens conforme horário e dia.
- Criados o acompanhamento público do pedido em `/pedido/[id]` e o painel da loja em `/painel`, com autenticação, estados do pedido, ações operacionais e atualização automática.
- Adicionadas edição do pedido pelo cliente e pela loja, validação dos quatro últimos dígitos do WhatsApp, histórico de alterações e contato sobre o pedido.
- Integradas notificações do BotConversa para a loja e para o cliente, com botão de WhatsApp como alternativa quando o envio automático falha.
- Criado `/meus-pedidos`, com pedidos guardados no aparelho e resumo sem dados pessoais; o painel recebeu busca, filtros de período e agrupamento do histórico.
- Adicionados scripts para ambiente local com backend de teste isolado e pedidos de exemplo.

## 3. Conta de cliente e segurança

- Criadas páginas de cadastro, login, recuperação de senha e Minha conta.
- Implementados hashes de senha, sessão assinada, invalidação de sessões após troca de senha e código de recuperação.
- Adicionada confirmação de troca de senha e verificação de conta por mensagem do WhatsApp via BotConversa, com aprovação manual no painel como alternativa.
- Ligados pedidos antigos à conta quando os dados conferem e adicionada a exibição dos pedidos da conta.
- A Política de Privacidade e a de Cookies foram atualizadas para descrever os fluxos de conta e retirada.

## 4. Calendário, conteúdo e políticas da loja

- Adicionadas datas sem atendimento e regras para calendário, avisos e estado “Aberto agora”.
- Confirmado e implementado o recesso de 24/12/2026 a 03/01/2027, com retorno em 04/01/2027.
- Atualizados conteúdo institucional, formas de contato, informações da Total Tech e páginas de trocas, privacidade e cookies.
- Registradas pendências que ainda precisam de decisão da Multsystems, como feriados futuros, retenção de dados, dados cadastrais e revisão jurídica.

## 5. Publicação e cópias de segurança

- Documentada a sequência de publicação do backend na Discloud, variáveis da Vercel, fluxos do BotConversa, DNS e testes antes da troca de domínio.
- Criado o script de backup/restauração de pedidos e contas e documentada a necessidade de baixar os dados antes de novos envios do backend.
- A publicação continua pendente: não houve push para o GitHub nem deploy solicitado nesta sessão.

## 6. Commits locais ainda não enviados

Os 12 commits que estão em `main` acima de `origin/main` cobrem:

| Commit | Mudança |
|---|---|
| `af27fb8` | Retirada na loja pelo carrinho, painel e acompanhamento do pedido |
| `e23c375` | Ambiente de teste local para site e backend |
| `d1bb361` | Aviso no celular sobre fechamento aos sábados |
| `7548057` | Plano de calendário, edição, contato e mensagens |
| `27f9d90` | Calendário de retirada, edição, contato e BotConversa |
| `a709219` | Ajustes de interface e correção do ambiente local |
| `7522d36` | Histórico, Meus pedidos e filtros do painel |
| `b2745d3` | Conta de cliente, recuperação e confirmação pelo BotConversa |
| `10004cd` | Instruções de publicação e backup/restauração |
| `30afb9b` | Datas sem atendimento e políticas de privacidade/cookies |
| `856623e` | Confirmação do recesso de fim de ano |
| `c77b66c` | Resumo de pendências e estado do projeto |

## 7. Alterações atuais ainda não commitadas

### No repositório do site

- Os limitadores locais da Vercel foram substituídos por chamadas autenticadas ao backend para login, cadastro, recuperação, retirada, edição do pedido, BotConversa e Meus pedidos.
- O site falha de forma explícita se não conseguir consultar o backend de limites. As políticas ficam fixas no backend; reiniciar o processo da Discloud zera os contadores em memória.
- Atualizados os documentos de publicação, conta, retirada e pendências; criado `docs/plano-limites.md`.
- Criados scripts auxiliares para telas CMD e verificação de arquivos. O verificador lê cada arquivo, registra o tamanho lido e ignora `.git`, `node_modules`, `.next` e `.teste-local`.

### No backend externo ao Git

Na pasta `Backend Multsystems`, fora do repositório:

- Adicionados o serviço em memória `src/services/limiteService.ts`, a rota autenticada `src/routes/limitesRoutes.ts` e seu registro em `src/index.ts`.
- Adicionados testes do serviço e o comando `npm run test:limites`.
- Políticas mantidas:

  | Ação | Limite |
  |---|---:|
  | Erros de login por WhatsApp | 5 em 15 min |
  | Erros de login por IP | 20 em 15 min |
  | Cadastro por IP | 5 por hora |
  | Pedido de troca por WhatsApp | 3 por dia |
  | Erros de código de recuperação por WhatsApp | 5 em 15 min |
  | Pedidos de retirada por IP | 5 em 10 min |
  | Erros dos dígitos de edição por pedido | 5 em 10 min |
  | Chamadas do BotConversa por WhatsApp | 10 em 15 min |
  | Consultas de Meus pedidos por IP | 20 em 10 min |

Essas alterações do backend não aparecem no `git status` do site e precisam ser incluídas no próximo pacote da Discloud antes de publicar o site que as consome.

### Arquivos soltos na raiz

Há quatro imagens Ecologie não rastreadas na raiz do workspace. Elas já estavam separadas do site e não foram alteradas nem incluídas nas mudanças do redesign.

## 8. Validações registradas

- Site: TypeScript, ESLint e build de produção passaram após a mudança dos limites.
- Backend: testes focados passaram (3 testes), checagem de tipos dos módulos novos passou e teste HTTP confirmou autenticação, limites e zeragem do contador de login.
- Verificador local: 388 arquivos lidos, sem falhas, excluindo dependências e caches.
- Não foram feitos push, publicação na Vercel ou envio à Discloud.
