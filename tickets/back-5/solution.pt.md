# Solução: Uma transação em volta do pedido inteiro

**Causa raiz.** O `placeOrder`, em `server/src/orders.ts`, gravava o pedido em passos soltos, pelo `dataSource.manager`: a linha do pedido, as parcelas e depois, linha por linha, uma conferência de estoque, a linha e a baixa do estoque. Cada gravação era confirmada sozinha. Quando uma linha seguinte não achava estoque, a função lançava um erro, o cliente recebia o 409 certo, e tudo o que tinha sido gravado antes do erro ficava no banco: um pedido com parte das linhas, e estoque baixado por mercadoria que ninguém comprou.

## Passo a passo

1. **Reproduza** com o carrinho do ticket: 409, e um pedido novo só com as panelas.
2. **Leia o `placeOrder`** e anote a ordem das gravações e das conferências. As conferências estão no meio das gravações.
3. **Envolva tudo numa transação.** O TypeORM entrega um `manager` para a função; todo comando feito com ele é confirmado junto, ou desfeito junto se a função lançar um erro:

   ```ts
   return dataSource.transaction(async (manager) => {
     const ids = [...new Set(input.items.map((item) => item.productId))].sort((a, b) => a - b);
     const products = await manager.find(Product, { where: { id: In(ids) }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
     const cart = await priceCart(manager, input, user.id, today, products);
     // …
   });
   ```

4. **Trave os produtos que você lê.** `pessimistic_write` é `SELECT … FOR UPDATE`: um segundo pedido do mesmo produto espera o primeiro terminar e então lê o estoque que sobrou. Travar na ordem dos ids impede que dois pedidos com os mesmos produtos fiquem esperando um pelo outro para sempre.
5. **Confira antes de gravar.** Some o que o carrinho pede de cada produto (o mesmo produto em duas cores é um estoque só) e compare com o estoque; lance o 409 antes de salvar qualquer coisa:

   ```ts
   const wanted = new Map<number, number>();
   for (const line of cart.lines) {
     wanted.set(line.product.id, (wanted.get(line.product.id) ?? 0) + line.quantity);
   }
   for (const line of cart.lines) {
     if (wanted.get(line.product.id)! > line.product.stock) {
       throw new ConflictError('Some items are no longer available', { items: stockProblem(line.product) });
     }
   }
   ```

6. **Depois grave**: o pedido, todas as linhas num `save` só, as parcelas, e o estoque de cada produto uma vez (`manager.decrement(Product, { id }, 'stock', quantity)`).

Só a transação já acaba com o bug (um erro desfaz tudo). Conferir primeiro e travar deixam a função mais fácil de confiar e fecham a corrida pelas últimas unidades.

A referência também acrescenta um teste de regressão, `server/src/routes/orderAllOrNothing.test.ts`: nada é gravado e nenhum estoque é baixado quando um item seguinte esgotou ou quando o único item está esgotado, dois pedidos das últimas unidades dão um 201 e um 409, e um pedido bom grava as linhas e baixa o estoque.

Depois rode `npm test`, repita os comandos `curl` depois de `npm run db:reset` e mova o cartão para **In QA**.
