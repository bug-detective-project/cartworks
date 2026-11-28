# Solução: Um pedido de devolução, regra por regra

**O que faltava.** O contrato, as tabelas, as telas e a decisão da equipe estavam lá. A rota que cria a devolução, `POST /api/orders/:id/returns`, não estava, nem as regras que dizem quando uma devolução pode ser pedida e quanto ela promete de volta.

## Passo a passo

1. **Leia o que o contrato fixa:** a `requestReturn` em `server/openapi.yaml`. O corpo é `{ items: [{ orderItemId, quantity }], reason }`; as respostas são 201 com um `ReturnRequest`, 401, 404, 409 e 422.
2. **Coloque as regras em `server/src/returns.ts`**, ao lado do `refundCents`, como funções que não sabem nada de HTTP:

   ```ts
   export const RETURN_WINDOW_DAYS = 30;

   export function returnProblem(order, items, today): 'not_delivered' | 'too_late' | 'too_many' | undefined {
     if (order.status !== 'delivered' || order.deliveredOn === null) return 'not_delivered';
     if (daysBetween(order.deliveredOn, today) > RETURN_WINDOW_DAYS) return 'too_late';
     if (items.length === 0 || items.some((item) => item.quantity < 1 || item.quantity > item.bought - item.alreadyReturned)) return 'too_many';
     return undefined;
   }

   export function requestRefundCents(order, lines, alreadyPromisedCents): number {
     const left = order.subtotalCents - order.discountCents + order.taxCents - alreadyPromisedCents;
     const asked = lines.reduce((sum, line) => sum + refundCents(line.item, line.returned), 0);
     return Math.max(0, Math.min(asked, left));
   }
   ```

   O `> RETURN_WINDOW_DAYS` mantém o 30º dia dentro do prazo. O `alreadyReturned` é o que o `heldByReturns(order)` conta para a linha: as unidades que as devoluções pendentes e aprovadas seguram.
3. **Crie a rota**, `server/src/routes/returns.ts`, e registre em `server/src/app.ts` (`app.use('/api', returnRoutes(deps.dataSource))`). Dentro de uma transação só:

   ```ts
   const request = await dataSource.transaction(async (manager) => {
     // Only who bought asks. For anyone else, the team included, the order is not there.
     const mine = await manager.findOne(Order, { where: { id, userId: user.id }, lock: { mode: 'pessimistic_write' } });
     if (!mine) {
       throw new NotFoundError('Order not found');
     }
     const order = (await loadOrder(manager, id))!;
     const held = heldByReturns(order);
     const lines = [...wanted].map(([orderItemId, quantity]) => {
       const bought = order.items.find((item) => item.id === orderItemId);
       if (!bought) {
         throw new UnprocessableError({ items: 'This item is not part of the order' });
       }
       return { bought, quantity };
     });
     const problem = returnProblem(order, lines.map((line) => ({ quantity: line.quantity, bought: line.bought.quantity, alreadyReturned: held.get(line.bought.id) ?? 0 })), today());
     if (problem) {
       throw new ConflictError(returnMessage(problem));
     }
     // … save the ReturnRequest and one ReturnItem per line
   });
   res.status(201).json(returnView(request));
   ```

   - O `wanted` é um `Map` montado a partir do corpo, somando as quantidades de uma linha que vem mais de uma vez.
   - A trava na linha do pedido faz duas devoluções das mesmas unidades esperarem uma pela outra: a segunda lê o que a primeira já segura.
4. **Salve a devolução** com `status: 'requested'`, `requestedOn: today()`, `decidedOn: null` e `refundCents: requestRefundCents(order, lines, promised)`, em que `promised` é a soma do `refundCents` das devoluções do pedido que não foram recusadas. Depois um `ReturnItem` por linha.
5. **Teste os casos** do cartão e do comentário da Nora com `curl`, e o botão na página do pedido. `npm run db:reset` entre as tentativas.

A referência também acrescenta um teste de regressão, `server/src/routes/returnRequest.test.ts`: a devolução e os 2119 por uma xícara, as recusas (não entregue, o 31º dia, mais do que foi comprado, um item de outro pedido, outro cliente, um motivo só de espaços), uma devolução recusada que não segura nada, duas devoluções chegando juntas, o limite do que foi pago, e a aprovação que devolve o estoque.

Depois rode `npm test` e mova o cartão para **In QA**.
