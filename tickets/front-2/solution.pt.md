# Solução: Toda aba ouve o carrinho que as outras salvam

**Causa raiz.** O `localStorage` é compartilhado pelas abas, e cada aba guarda o próprio carrinho em memória. Uma aba lia o carrinho guardado só ao abrir e gravava o carrinho inteiro a cada mudança. Ela nunca ouvia o que as outras abas gravavam, então uma aba aberta antes de um item ser adicionado continuava com o carrinho antigo, e a mudança seguinte dela salvava esse carrinho antigo por cima do novo.

## Passo a passo

1. **Reproduza** com duas abas, como no ticket.
2. **Leia como o carrinho é guardado.** O `main.tsx` cria a store a partir de `loadCart()` e chama `persistCart(store)`. Nada mais mexe no carrinho guardado.
3. **Veja a lacuna.** Nada no client trata o evento `storage` do navegador, que todas as outras abas recebem quando uma aba grava.
4. **Ouça o evento**, em `client/src/store/cartStorage.ts`:

   ```ts
   export function syncAcrossTabs(store: CartStore): () => void {
     const onStorage = (event: StorageEvent) => {
       if (event.key === CART_KEY || event.key === null) {
         store.dispatch(replaced(parseCart(event.key === null ? null : event.newValue)));
       }
     };
     window.addEventListener('storage', onStorage);
     return () => window.removeEventListener('storage', onStorage);
   }
   ```

   `replaced` é o reducer que recebe um carrinho inteiro. `parseCart` é a mesma conferência que o `loadCart` usa, então um valor que não é um carrinho vira um carrinho vazio em vez de quebrar a aba. `event.key === null` é o que uma aba recebe quando outra limpa o armazenamento.
5. **Comece a ouvir** em `client/src/main.tsx`, ao lado de `persistCart(store)`: `syncAcrossTabs(store);`.

O `persistCart` já deixa de gravar um valor que já está guardado, então a aba que recebe um carrinho não o grava de volta e não começa uma troca sem fim entre as abas.

A referência também acrescenta um teste de regressão, `client/src/store/cartTabs.test.ts`: uma mudança vinda de outra aba substitui o carrinho desta e a mudança seguinte a mantém, um carrinho esvaziado é acompanhado, outras chaves são ignoradas e nada é gravado de volta.

Depois rode `npm test`, teste as duas abas de novo e mova o cartão para **In QA**.
