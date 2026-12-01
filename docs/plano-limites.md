# Limites de tentativa no backend

## Objetivo

Mover os contadores de segurança que hoje vivem na memória da Vercel para o processo único do backend na Discloud, mantendo os limites, as respostas e o momento em que cada fluxo registra a tentativa. O site não deve permitir escolher valores de limite nem armazenar contadores locais como alternativa.

## Comportamento mantido

| Política | Limite | Quando conta |
|---|---:|---|
| Login por WhatsApp | 5 erros em 15 minutos | Senha incorreta ou conta inexistente; login correto zera esse contador |
| Login por IP | 20 erros em 15 minutos | Mesmo erro de login; sucesso não zera |
| Cadastro por IP | 5 em 1 hora | Depois de validar o formulário, antes de tentar criar a conta |
| Pedido de troca por WhatsApp | 3 em 24 horas | Depois de validar os dados, mesmo se não houver conta |
| Código de recuperação por WhatsApp | 5 erros em 15 minutos | Código incorreto ou conta inexistente; acerto zera esse contador |
| Retirada por IP | 5 em 10 minutos | Depois de validar o pedido e a data |
| Dígitos para editar pedido | 5 erros por pedido em 10 minutos | Quando os quatro dígitos do WhatsApp não conferem |
| BotConversa por WhatsApp | 10 em 15 minutos | Depois de validar token e corpo |
| Meus pedidos por IP | 20 em 10 minutos | Depois de validar a lista enviada |

As conferências de senha atual em Minha conta continuam compartilhando o limite por WhatsApp do login, como antes. O código de recuperação também continua com seu limite próprio, embora não estivesse na lista resumida da pendência.

## Implementação

1. Criar no backend um serviço em memória com políticas fixas, limpeza de ocorrências expiradas e operações de consulta, registro, consumo e zeragem.
2. Expor as operações em uma rota protegida por `X-Site-Token`, sem aceitar duração ou quantidade fornecidas pelo chamador.
3. Criar no site um cliente servidor para essa API e substituir os limitadores locais nas ações de conta, BotConversa, retirada e Meus pedidos.
4. Em falha de comunicação com o limitador, falhar fechado e devolver uma resposta explícita, sem prosseguir com a ação protegida.
5. Atualizar a documentação de execução e adicionar testes focados nas janelas, no bloqueio, na limpeza e na separação das chaves.

## Validação

- Testes unitários do serviço para todos os comportamentos temporais relevantes.
- TypeScript e ESLint do site.
- Teste do backend local e chamada autenticada da rota de limite.
- Build do site quando os testes focados e verificações estáticas passarem.

## Estado

- [x] Plano e políticas definidos.
- [x] Implementar serviço e rota autenticada no backend.
- [x] Integrar ações e rotas do site, incluindo o limite existente para os dígitos de edição do pedido.
- [x] Atualizar documentação e executar validações.
