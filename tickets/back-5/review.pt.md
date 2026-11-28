# Code review: CW-205, cinco gravações que tinham que ser uma

O cliente ouviu "não", e o banco já tinha dito "sim" para metade do pedido. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Um pedido são várias linhas em várias tabelas: o pedido, as linhas dele, as parcelas e uma mudança de estoque por produto. Elas só fazem sentido juntas.
- Cada uma era gravada pelo próprio comando, e cada comando era definitivo no momento em que rodava.
- A conferência de estoque ficava entre as gravações. Uma falha no meio parava a função, não as gravações já feitas.
- A resposta da API estava certa, então a tela parecia certa e ninguém via o meio pedido até o admin da loja listá-lo.

## Por que o conserto de referência está certo

- Uma transação torna o "tudo ou nada" trabalho do banco. Um erro em qualquer ponto, por qualquer motivo (estoque, conexão caída, um bug escrito no ano que vem), não deixa nada para trás.
- As conferências vêm antes das gravações, então na recusa normal nada chega a ser gravado.
- Os produtos ficam travados enquanto o estoque é lido e baixado, então dois clientes não conseguem comprar os dois a última unidade.
- As travas são pegas numa ordem fixa, o que evita deadlock entre pedidos com produtos em comum.

## Compare com o seu conserto

- Você levou a conferência de estoque para o começo e deixou as gravações fora de uma transação? O caso do ticket está consertado. Uma falha em qualquer gravação seguinte (a conexão cai depois da linha do pedido) deixa o mesmo meio pedido, e dois pedidos ao mesmo tempo ainda passam juntos pela conferência.
- Você limpou num `catch` (apagou o pedido, devolveu o estoque)? A limpeza também pode falhar, e por um instante o meio pedido fica visível para todo mundo. Desfazer na mão o que o banco desfaz por você é mais código e menos seguro.
- Você abriu uma transação e continuou usando `dataSource.manager` ou um repositório lá dentro? Esses comandos rodam fora da transação, em outra conexão. Tudo tem que passar pelo `manager` que a função recebe.
- Você conferiu o estoque sem trava? Duas requisições leem 3, as duas subtraem 2, e a loja vendeu quatro de três.
- Você baixou o estoque com `product.stock -= n; save(product)` em vez de um decremento atômico? Sem a trava, isso sobrescreve o que outro pedido acabou de gravar.
- Você capturou o erro dentro da transação e retornou normalmente? A transação então é confirmada.
