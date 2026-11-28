# Code review: CW-204, a requisição escolheu as próprias colunas

Um formulário com três campos era salvo por um código que aceitava qualquer quantidade deles. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O corpo de uma requisição é o que o remetente escreveu. Um tipo do TypeScript em `req.body` é uma declaração sobre o que o código espera, sem efeito nenhum em tempo de execução.
- A API é tolerante de propósito: campos que o contrato não nomeia passam na validação, para clientes de versões diferentes continuarem funcionando. Tolerar um campo não é o mesmo que usá-lo.
- O `Object.assign(user, body)` transformou essa tolerância em gravação: toda chave da requisição virou uma coluna da conta.
- O `role` mora na mesma linha que o nome. Uma linha de código de conveniência ligou o formulário do perfil ao sistema de permissões.

## Por que o conserto de referência está certo

- Ele nomeia o que pode mudar, três campos, e lê só esses. Todo o resto fica fechado por padrão, inclusive colunas que ainda não existem.
- Cada campo é atribuído depois da própria conferência, então as conferências não podem ser contornadas enviando o valor em outra chave.
- A conta que muda é sempre a da sessão (`currentUser`), nunca uma indicada pela requisição.
- Mudar papéis fica onde deve: numa rota do admin que pergunta quem está chamando.

## Compare com o seu conserto

- Você apagou o `role` do corpo antes do `Object.assign`? O papel ficou fechado, e `id`, `passwordHash` e `joinedOn` continuam abertos. Com o `id`, a requisição salva por cima de **outra conta**. Uma lista de campos proibidos nunca fica pronta.
- Você respondeu 400 ou 422 quando o `role` está presente? É uma escolha razoável em geral, mas aqui os critérios de aceite dizem que ele é ignorado, e o contrato deixa campos desconhecidos passarem por um motivo. E as outras colunas continuam precisando ser fechadas.
- Você apertou o contrato (`additionalProperties: false`) e manteve o `Object.assign`? A porta está fechada hoje por uma configuração em outro arquivo. A rota deve ser segura por conta própria.
- Você conferiu o papel no client, e escondeu o link Admin dos clientes? O link nunca foi o problema.
- Você olhou as outras rotas que salvam o que uma requisição envia? Os endereços salvos e o formulário de produto do admin montam os seus objetos campo por campo. Esse é o padrão a copiar.
