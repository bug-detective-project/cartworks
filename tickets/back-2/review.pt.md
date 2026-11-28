# Code review: CW-202, quatro arredondamentos não fazem uma soma

Cada parcela parecia certa sozinha, e as quatro juntas não davam o pedido. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Dinheiro neste app é sempre centavos inteiros, então muitas vezes o total não divide por quatro.
- O código dividia e arredondava cada parcela por conta própria. Arredondar é uma decisão local; "as partes somam o todo" é uma decisão global, e nada no código dizia isso.
- Dependendo da fração, as quatro parcelas ficavam um centavo a menos (um quarto de centavo arredondado para baixo quatro vezes), dois centavos a mais (meio centavo arredondado para cima quatro vezes) ou um centavo a mais (três quartos arredondados para cima). O bug parecia aleatório, e por isso durou.

## Por que o conserto de referência está certo

- Ele nunca arredonda. A divisão inteira dá o que toda parcela tem, e o resto é calculado e colocado de propósito.
- A soma está certa por construção, para qualquer total, sem casos especiais.
- Segue a regra que a loja escreveu: a primeira parcela leva a diferença. O cliente paga os centavos a mais hoje, e as três cobranças seguintes são idênticas.
- Uma função serve a cotação e o pedido, então o que o cliente viu no checkout é o que fica gravado.

## Compare com o seu conserto

- Você trocou `Math.round` por `Math.floor` ou `Math.ceil` em todas as parcelas? O erro agora vai sempre para o mesmo lado, até três centavos a menos ou a mais, e continua sendo um erro.
- Você colocou o resto na **última** parcela? A soma está certa, e não é a regra da loja: os critérios de aceite dizem a primeira, e o cliente concordou com aquele cronograma.
- Você espalhou o resto (um centavo em cada uma das primeiras parcelas)? A soma está certa e as três últimas deixaram de ser iguais.
- Você calculou a primeira parcela como `total - 3 * Math.round(total / 4)`? Teste um total de 2: três parcelas de 1 e uma primeira de -1.
- Você dividiu em dólares (`total / 100 / 4`) e converteu de volta? Ponto flutuante traz os próprios centavos: fique em inteiros do começo ao fim.
- Você corrigiu os valores na tela, onde o cronograma é mostrado? O pedido gravado continua com as parcelas erradas, e é o pedido gravado que é cobrado.
