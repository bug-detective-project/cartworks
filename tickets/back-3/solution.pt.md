# Solução: Saber quem pede não é saber o que pode ver

**Causa raiz.** A `GET /api/orders/:id` está atrás do `requireUser`, então só uma conta logada chega a ela: isso é **autenticação**. Depois ela carregava o pedido pelo id e o devolvia, sem perguntar se aquela conta pode ver aquele pedido: faltava **autorização**. Os ids de pedido são números pequenos que sobem de um em um, então qualquer cliente conseguia ler todos os pedidos contando.

## Passo a passo

1. **Reproduza** como Jordan: `GET /api/orders/1` devolve o pedido da Maya.
2. **Leia a rota** em `server/src/routes/orders.ts`. Ela chama `loadOrder(dataSource, Number(req.params.id))` e responde com o que encontrar.
3. **Decida quem pode ver um pedido**: o cliente dele, e a equipe da loja (staff e owner), que abre pedidos pelo admin.
4. **Confira isso na rota**, e responda o mesmo que para um pedido que não existe:

   ```ts
   router.get('/orders/:id', async (req, res) => {
     const user = currentUser(res);
     const order = await loadOrder(dataSource, Number(req.params.id));
     // An order is its customer's and the team's. For anyone else it does not exist: the answer
     // does not even tell that the number is taken.
     if (!order || (order.userId !== user.id && user.role === 'customer')) {
       throw new NotFoundError('Order not found');
     }
     res.json(orderView(order));
   });
   ```

5. **Confira os três tipos de visitante**: o cliente (200 nos dele, 404 nos dos outros), staff e owner (200 em qualquer um), ninguém logado (401, do `requireUser`).

A referência também acrescenta um teste de regressão, `server/src/routes/orderOwner.test.ts`: um cliente abre o próprio pedido, recebe o mesmo 404 para o de outro cliente e para um que não existe, a equipe abre qualquer um, e a lista tem só os do cliente.

Depois rode `npm test`, teste o endereço com outro número e mova o cartão para **In QA**.
