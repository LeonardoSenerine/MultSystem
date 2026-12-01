# Publicar o site novo: Discloud, Vercel e DNS

Passo a passo para colocar no ar o site novo (Vercel), o backend novo (Discloud, conta da empresa) e apontar o domínio
`multsystems.com.br` (DNS na Locaweb). Ordem importa: o backend primeiro, o site depois e o DNS por último.

**Nada aqui é feito automaticamente.** Criar a conta da Discloud, enviar o pacote, criar variáveis, fazer o push e mexer
no DNS são passos seus.

## 0. Antes de tudo

- **Renove o domínio `multsystems.com.br`.** Ele vence em **17/12/2026** (Registro.br). Sem domínio, nada do resto vale.
- Tenha à mão: acesso ao painel da **Locaweb** (DNS), à **Vercel** (projeto `multsystems`), ao **GitHub** (push) e ao
  **BotConversa**.
- Se o CSV de produtos hoje é enviado por outra pessoa, avise-a: o endereço do catálogo vai mudar (passo 2.5).

## 1. Gerar o pacote do backend

Na pasta `Backend Multsystems` (PowerShell):

```
powershell -ExecutionPolicy Bypass -File .\empacotar-discloud.ps1
```

Isso cria `Backend Multsystems\pacote-discloud\`:

- `multsystems-api.zip`: o que vai para a Discloud (código, `produtos.csv` atual, `discloud.config` e um `.env` de produção
  com as senhas já preenchidas). **Não** vão as 4.700 cópias antigas do CSV, o `node_modules` nem o seu `.env` atual.
- O pacote inclui `/api/limites`, necessário para o login, cadastro, recuperação de conta, retirada, edição de pedido,
  BotConversa e Meus pedidos do site. Envie esta versão do backend antes de publicar o site atualizado.
- `SEGREDOS-NAO-COMPARTILHAR.txt`: os valores que você coloca na Vercel (passo 3) e os logins do backend. **Guarde num
  gerenciador de senhas e apague o arquivo.**

O login de administrador (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) e o do painel do backend são **reaproveitados do `.env` atual**,
então o envio automático do CSV continua com as mesmas credenciais. O endereço final será `https://multsystemsapi.discloud.app`
(se quiser outro nome: `-Id nomedesejado`, de 3 a 30 letras minúsculas e números).

## 2. Discloud (conta da empresa)

1. Crie a conta da empresa e contrate um plano que permita **sites/APIs** (o app usa 512 MB de RAM).
2. Envie o `multsystems-api.zip` pelo painel (adicionar app → enviar arquivo) ou pela ferramenta de linha de comando da
   Discloud. Aguarde o app ficar online.
3. Confira no navegador:
   - `https://<id>.discloud.app/api/health` responde `ok`;
   - `https://<id>.discloud.app/api/produtos` mostra os produtos.
   - As ações do site que usam limites só funcionam depois que o novo backend estiver no ar; esses contadores são mantidos
     na memória do processo e zeram quando ele reinicia.
4. **Teste se os dados sobrevivem a um novo envio** (a Discloud pode apagar a pasta do app a cada envio):
   1. faça um pedido de teste pelo site (passo 3);
   2. baixe os dados: `scripts\baixar-backup.ps1` (veja a seção 6);
   3. envie o zip de novo;
   4. confira se o pedido continua. Se sumiu, restaure com o mesmo script e **sempre baixe antes de enviar uma versão nova**.
5. **Catálogo e CSV:**
   - na Vercel, `CATALOGO_API_URL` passa a ser `https://<id>.discloud.app/api/produtos` (já está no arquivo de segredos);
   - a ferramenta que envia o CSV (csv-watcher-cli) precisa apontar para `https://<id>.discloud.app`, com o mesmo
     e-mail e a mesma senha de antes. Rode um envio de teste e confira se o catálogo atualiza;
   - o app antigo da Discloud (`multsystems.discloud.app`) só deve ser desligado **depois** que o DNS novo estiver
     funcionando e o catálogo novo conferido.

## 3. Vercel

1. Em **Settings → Environment Variables** do projeto `multsystems`, crie (Production **e** Preview) as variáveis do arquivo
   `SEGREDOS-NAO-COMPARTILHAR.txt`:

   | Variável | O que é |
   |---|---|
   | `PEDIDOS_API_URL` | `https://<id>.discloud.app` |
   | `PEDIDOS_API_TOKEN` | igual ao `SITE_API_TOKEN` do backend (já vem igual no arquivo) |
   | `PAINEL_SENHA` | senha do `/painel` da loja |
   | `PAINEL_SEGREDO` | assina o login do painel |
   | `CONTA_SEGREDO` | assina o login dos clientes |
   | `BOTCONVERSA_ENTRADA_TOKEN` | protege a rota que recebe as mensagens do BotConversa |
   | `CATALOGO_API_URL` | `https://<id>.discloud.app/api/produtos` |

   Já existentes e que continuam: `BOTCONVERSA_WEBHOOK_URL` (avisos para a loja) e, se usar, `NEXT_PUBLIC_GA_ID` e os números
   de WhatsApp (`WHATSAPP_MULTSYSTEMS`, `WHATSAPP_TOTALTECH`).
2. **Só depois das variáveis**, faça o `push` (a Vercel publica a `main` sozinha):

   ```
   "%LOCALAPPDATA%\Programs\MinGit\cmd\git.exe" -C "C:\Users\tecnico1\Desktop\Projeto-site" push
   ```
3. Teste no endereço da Vercel (`multsystems.vercel.app`), **antes** do DNS:
   - "Retirar na loja" no carrinho cria um pedido e mostra o código;
   - `/painel` entra com a senha e mostra o pedido; confirmar e marcar como pronto funcionam;
   - `/conta/criar` cria uma conta; `/meus-pedidos` mostra o pedido;
   - o catálogo carrega do backend novo.

## 4. BotConversa

- **Avisos ao cliente** (confirmado, pronto, cancelado): o site manda para o fluxo ligado ao webhook. Se o bot falhar ou
  estiver desligado, o painel mostra o botão "Enviar pelo WhatsApp" como reserva.
- **Confirmação de troca de senha e de conta:** crie o fluxo que recebe as mensagens "Confirmar troca de senha" e
  "Confirmar minha conta" e chama `https://<site>/api/botconversa/entrada?token=<BOTCONVERSA_ENTRADA_TOKEN>`. O passo a passo
  está no `README.md` (seção do BotConversa). Sem o fluxo, as confirmações ficam no `/painel/contas` para a loja aprovar.
- Confirme no plano do BotConversa que responder a uma conversa iniciada pelo cliente não tem cobrança à parte.

## 5. DNS: apontar o domínio para a Vercel (Locaweb)

1. Na Vercel, **Settings → Domains**: adicione `multsystems.com.br` e `www.multsystems.com.br`. A Vercel mostra os registros
   que ela espera. **Use os valores que ela mostrar.** Em geral são:
   - `multsystems.com.br`: registro **A** para `76.76.21.21`;
   - `www`: registro **CNAME** para `cname.vercel-dns.com`.
2. No painel da **Locaweb**, em DNS do domínio, **altere só** o registro A do domínio e o do `www` para esses valores.
   **Não mexa em MX, SPF, DKIM nem em outros registros:** o e-mail da loja depende deles.
3. Um dia antes, se possível, baixe o TTL desses registros para 5 minutos: se algo der errado, voltar o valor antigo
   desfaz a troca rápido. Anote os valores antigos antes de alterar.
4. Aguarde a propagação (de minutos a algumas horas). A Vercel emite o certificado HTTPS sozinha.
5. Na Vercel, crie `NEXT_PUBLIC_SITE_URL=https://multsystems.com.br` e publique de novo (endereços canônicos, sitemap e
   dados do Google).
6. Teste: `https://multsystems.com.br` abre o site novo; mande e receba um e-mail de teste da loja para confirmar que o e-mail
   continua funcionando.
7. O endereço antigo da Locaweb (hospedagem do site antigo) só deve ser cancelado depois de alguns dias sem problemas.

## 6. Cópia de segurança dos pedidos e das contas

O backend guarda uma cópia por dia (últimas 30), mas, se a hospedagem apagar a pasta do app a cada envio, elas vão juntas.
Por isso, **baixe para o seu computador**:

```
powershell -ExecutionPolicy Bypass -File scripts\baixar-backup.ps1 -Url https://<id>.discloud.app
```

- Pergunta o e-mail e a senha de administrador do backend. Salva `pedidos-AAAA-MM-DD-HHMM.json` e `contas-...json` em
  `Documentos\backup-multsystems`.
- **Faça isso antes de cada novo envio do backend** e, de rotina, toda semana.
- Para restaurar depois de um envio que apagou os dados:

  ```
  powershell -ExecutionPolicy Bypass -File scripts\baixar-backup.ps1 -Url https://<id>.discloud.app -Restaurar C:\caminho\pedidos-....json -Tipo pedidos
  ```

  Se já houver dados no backend, o script avisa e só substitui com `-Forcar` (guardando antes o arquivo atual).
- Os arquivos têm nome e WhatsApp dos clientes: guarde só numa pasta sua.

## 7. Se algo der errado

- **Site fora do ar depois do DNS:** volte os registros A e CNAME aos valores antigos anotados (passo 5.3).
- **Pedido não cria / painel sem pedidos:** confira `PEDIDOS_API_URL` e se `PEDIDOS_API_TOKEN` é idêntico ao `SITE_API_TOKEN`
  do `.env` dentro do app na Discloud; olhe os logs do app.
- **Catálogo vazio:** confira `CATALOGO_API_URL` e `https://<id>.discloud.app/api/produtos`.
- **Perdeu pedidos depois de um envio:** restaure o último backup baixado (seção 6).
