# Solução: Um caminho precifica o carrinho, e ele conta os pedidos anteriores do cliente

**Causa raiz.** A regra existe: o `applyCoupon`, em `server/src/coupons.ts`, recusa um cupom de um uso por cliente quando `previousUses > 0`. Mas `previousUses` era opcional, e o bloco que aplica um cupom tinha sido copiado em três lugares (conferir um código, cotar um carrinho, fazer um pedido). Nenhuma das cópias contava os pedidos anteriores do cliente, então a regra sempre rodava com zero e nunca recusava.

## Passo a passo

1. **Reproduza** como Maya: o WELCOME10 é aceito na página do carrinho e num pedido novo.
2. **Ache todo lugar em que um cupom é aplicado.** `POST /coupons/validate` e `POST /cart/quote`, em `server/src/routes/cart.ts`, e o `placeOrder`, em `server/src/orders.ts`. Três cópias de: achar o cupom, `applyCoupon(coupon, { subtotalCents, today })`, 422 na recusa.
3. **Veja o que a regra precisa.** O `applyCoupon` confere `coupon.onePerCustomer && previousUses > 0`. Ninguém entrega o `previousUses`.
4. **Traga as três cópias para uma função** em `server/src/orders.ts`, que precifica as linhas, acha o cupom e conta os usos anteriores:

   ```ts
   export async function priceCart(manager, cart, userId, today, products?) {
     // …the lines and the subtotal, as before…
     let coupon: Coupon | null = null;
     let discountCents = 0;
     const code = cart.couponCode?.trim().toUpperCase();
     if (code) {
       coupon = await manager.findOneBy(Coupon, { code });
       if (!coupon) {
         throw new CouponRefused('This coupon does not exist.');
       }
       // A canceled order gives the coupon back.
       const previousUses = userId === undefined ? 0 : await manager.countBy(Order, { userId, couponCode: code, status: Not('canceled') });
       const applied = applyCoupon(coupon, { subtotalCents, today, previousUses });
       if (!applied.ok) {
         throw new CouponRefused(couponMessage(applied.reason, coupon));
       }
       discountCents = applied.discountCents;
     }
     return { lines, coupon, totals: quote(priced, discountCents, today) };
   }
   ```

   Cada rota chama essa função e diz o campo que a requisição dela usou para o código (`code` no validate, `couponCode` na cotação e no pedido), por um pequeno envoltório que transforma `CouponRefused` num 422 nesse campo.
5. **Torne a regra impossível de pular.** No `applyCoupon`, `previousUses` passa a ser obrigatório: uma chamada que o esquece não compila.
6. **Feche a última brecha no `placeOrder`.** Dois pedidos do mesmo cliente enviados no mesmo instante contariam zero os dois. Dentro da transação, trave a linha do cliente antes de contar, quando o pedido traz um cupom:

   ```ts
   if (input.couponCode) {
     await manager.findOne(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
   }
   ```

A referência também acrescenta um teste de regressão, `server/src/routes/couponOnce.test.ts`: recusado nos três lugares para o cliente que já usou, aceito uma vez e depois recusado para um cliente novo, aceito para um visitante, e devolvido por um pedido cancelado.

Depois rode `npm test`, teste o WELCOME10 como Maya de novo e mova o cartão para **In QA**.
