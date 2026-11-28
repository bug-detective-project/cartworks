# Code review: CW-201, uma regra, três portas

A regra foi escrita uma vez e certa, e três cópias do código em volta dela esqueceram de fazer a pergunta certa. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O `applyCoupon` é uma função pura: decide com o que recebe. Se o cliente já usou o cupom é algo que só o banco sabe, então quem chama tem que trazer essa informação, como `previousUses`.
- Esse argumento era opcional. Deixá-lo de fora não era erro em lugar nenhum: nem para o compilador, nem em tempo de execução.
- O código que chama a regra foi copiado em três rotas. Uma cópia feita antes de `previousUses` importar foi colada mais duas vezes, e a omissão foi junto.
- As telas faziam parecer certo: a página do carrinho pergunta à primeira rota, o checkout à segunda e à terceira, e as três concordavam entre si.

## Por que o conserto de referência está certo

- Uma função precifica o carrinho com o seu cupom. Conferir, cotar e pedir não conseguem discordar, porque rodam o mesmo código.
- Os usos anteriores são contados onde o cliente e o banco estão os dois à mão, e os pedidos cancelados ficam de fora, então um pedido cancelado devolve o cupom.
- `previousUses` agora é obrigatório. O engano que causou este bug não compila mais.
- Um visitante não tem pedidos: zero usos, por definição e não por acaso.
- A linha do cliente fica travada enquanto um pedido com cupom é feito, então dois pedidos enviados juntos são contados um depois do outro.

## Compare com o seu conserto

- Você consertou a rota do `curl` do ticket e parou? A página do carrinho agora recusa, e o `POST /api/orders` ainda dá o desconto a quem chamar direto, ou a quem aplicou o código antes de entrar na conta. Confira as três.
- Você acrescentou a contagem em cada uma das três cópias? As três estão certas hoje. A próxima regra de cupom vai ser acrescentada de novo em duas delas.
- Você contou todo pedido com o código, inclusive os cancelados? Um cliente cujo primeiro pedido foi cancelado nunca consegue usar o cupom que lhe foi prometido.
- Você contou pelo e-mail, ou pelo nome do pedido, em vez do id do cliente? Dois clientes podem ter o mesmo nome; um e-mail pode mudar.
- Você recusou só no client (escondeu o campo, comparou com o histórico de pedidos no navegador)? A API continua aberta, e é a API que o parceiro do app de celular chama.
- Você fez a conferência do visitante falhar por não haver cliente? Visitantes aplicam códigos antes de entrar na conta todos os dias; o pedido em si precisa de conta, e é ali que a contagem decide.
