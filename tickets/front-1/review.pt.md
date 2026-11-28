# Code review: CW-101, uma pergunta, uma resposta

"Quantas coisas há no carrinho?" era respondida em dois lugares, de dois jeitos. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O carrinho fica na store do Redux como uma lista de linhas, cada uma com uma quantidade.
- O `selectCartCount` já diz como contar: a soma das quantidades. A gaveta e a página do carrinho usam esse seletor.
- O cabeçalho não usava. Ele lia a lista e pegava o tamanho, que conta linhas. Os dois só concordam enquanto cada linha tem uma unidade.

## Por que o conserto de referência está certo

- O cabeçalho pergunta ao mesmo seletor que todo mundo. Existe uma definição de "tamanho do carrinho", e ela está na store, ao lado do carrinho.
- Nada é calculado no componente, então a próxima tela que precisar do número tem um lugar óbvio para buscar.
- O nome acessível do botão vem do mesmo valor: o leitor de tela ouve o número que o cliente que enxerga vê.

## Compare com o seu conserto

- Você somou as quantidades dentro do `Header.tsx` com um `reduce`? O número está certo hoje, e a regra voltou a morar em dois lugares. A próxima mudança em como o carrinho é contado tem que lembrar dos dois.
- Você mudou o `selectCartItems` ou o reducer para cada unidade virar uma linha? O tamanho no cabeçalho ficaria certo, e a página do carrinho, a gaveta, a cotação e o pedido passariam a ver outro carrinho.
- Você consertou o texto do botão e deixou o `aria-label` com o valor antigo, ou o contrário? Os dois têm que dizer o mesmo número.
- Você fez a gaveta e a página contarem linhas, para os três concordarem no número menor? Eles concordam, e estão todos errados: o cliente está comprando três coisas.
