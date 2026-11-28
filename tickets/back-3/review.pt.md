# Code review: CW-203, estar logado não é o mesmo que ter permissão

A porta pedia uma chave e depois abria todas as salas. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Duas perguntas protegem dados: **quem é você** (autenticação) e **você pode ver isto** (autorização). A rota respondia só a primeira.
- O id no endereço vem do visitante. Tudo o que o visitante consegue digitar, ele consegue trocar.
- A rota da lista estava segura porque filtra pelo cliente. A rota de um pedido usava o mesmo carregador sem esse filtro, e parecia pronta porque todo teste com o cliente certo passava.
- Ids em sequência tornaram trivial percorrer todos os pedidos. Eles não causaram o bug; tornaram fácil usá-lo.

## Por que o conserto de referência está certo

- A conferência está no servidor, por onde o dado sai. Não dá para contar com nenhuma tela para escondê-lo.
- Permite exatamente os dois grupos que a loja nomeou: o cliente do pedido e a equipe.
- "Não é seu" e "não existe" recebem o mesmo 404 com o mesmo corpo, então as respostas não revelam quais números são pedidos.
- O 401 para um visitante sem sessão continua vindo primeiro, do `requireUser`.

## Compare com o seu conserto

- Você respondeu 403 para o pedido de outro cliente? É honesto, e confirma que o pedido existe: o visitante consegue mapear quais números são de verdade. O ticket pede a mesma resposta de um pedido que não existe.
- Você escondeu o link ou redirecionou no client quando o pedido não é do cliente? A API continua respondendo a qualquer um com `curl`.
- Você filtrou pelo cliente para todo mundo, inclusive a equipe? O botão **View** do admin da loja agora mostra "Order not found" para a Nora e o Daniel.
- Você comparou `order.customer.email` com o e-mail da sessão? Funciona até um cliente trocar de e-mail entre as duas leituras; o id é a identidade.
- Você trocou para ids de pedido aleatórios em vez de conferir o dono? Mais difícil de adivinhar não é o mesmo que protegido: o endereço de um pedido vai parar em e-mails, no histórico do navegador e em capturas de tela enviadas ao suporte.
- Você procurou o mesmo engano por perto? O pedido de devolução (`POST /api/orders/:id/returns`) e os endereços salvos também recebem um id do visitante. Eles são conferidos; vale a pena saber por quê.
