# Solução: Um hook guarda o cupom

**O que havia de errado com o código.** Nada que o cliente pudesse ver. `CartDrawer.tsx`, `CartPage.tsx` e `CheckoutPage.tsx` tinham cada um as mesmas vinte e poucas linhas: dois estados (a recusa e o indicador de pendência), o `applyCoupon`, que lê o formulário, pergunta ao `validateCoupon` e despacha `couponSet`, e o `removeCoupon`. Três cópias são três lugares para mudar, e três chances de esquecer um.

## Passo a passo

1. **Rode os testes primeiro** (`npm test`): eles são a rede de segurança de uma refatoração. Passam agora e têm que passar a cada passo.
2. **Compare as cópias** e anote o que elas dividem: o cupom do carrinho vindo da store, um erro, um indicador de pendência, aplicar e remover.
3. **Crie o hook** com uma cópia da lógica, sem eventos de formulário:

   ```ts
   // client/src/hooks/useCoupon.ts
   import { useCallback, useState } from 'react';
   import { toCartLines, validateCoupon } from '../api/cart.ts';
   import { ApiError } from '../api/http.ts';
   import { couponSet } from '../store/cartSlice.ts';
   import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
   import { selectCartItems, selectCouponCode } from '../store/selectors.ts';

   export function useCoupon() {
     const dispatch = useAppDispatch();
     const code = useAppSelector(selectCouponCode);
     const items = useAppSelector(selectCartItems);
     const [error, setError] = useState<string | null>(null);
     const [pending, setPending] = useState(false);

     const apply = useCallback(
       async (typed: string) => {
         const wanted = typed.trim();
         if (wanted === '') {
           setError('Enter a coupon code');
           return;
         }
         setPending(true);
         setError(null);
         try {
           const accepted = await validateCoupon(wanted, toCartLines(items));
           dispatch(couponSet(accepted.code));
         } catch (problem) {
           setError(problem instanceof ApiError ? (problem.fields.code ?? problem.message) : 'The coupon could not be checked. Try again.');
         } finally {
           setPending(false);
         }
       },
       [dispatch, items],
     );

     const remove = useCallback(() => {
       setError(null);
       dispatch(couponSet(null));
     }, [dispatch]);

     return { code, error, pending, apply, remove };
   }
   ```

4. **Troque uma tela por vez**, rodando os testes depois de cada uma: apague a cópia dela, chame `const coupon = useCoupon();` e leia `coupon.code`, `coupon.error` e `coupon.pending` na marcação.
5. **Tire também a marcação repetida** (opcional, e é o que a referência faz): um componente `CouponField`, em `client/src/components/CouponField.tsx`, usa o hook e mostra o campo ou o cupom aplicado; as três telas renderizam `<CouponField />`, e a página do carrinho e o checkout passam a descrição do cupom que vem da cotação.
6. **Confira que mais nada chama a API**: uma busca por `validateCoupon(` em `client/src` acha só o hook.

A referência também acrescenta um teste do hook, `client/src/hooks/useCouponShared.test.tsx`: aplicar, recusar com as palavras do servidor, recusar um código vazio sem requisição, remover e o indicador de pendência.

Depois rode `npm test`, teste WELCOME10 e COZY15 nas três telas e mova o cartão para **In QA**.
