# Solução: Um seletor conta o carrinho

**Causa raiz.** O cabeçalho calcula o próprio número: `useAppSelector(selectCartItems).length`. Isso é quantas **linhas** o carrinho tem. A gaveta e a página do carrinho leem `selectCartCount`, que soma as **quantidades** das linhas. Com uma unidade por linha os dois dão o mesmo, e por isso ninguém percebeu.

## Passo a passo

1. **Reproduza.** Adicione **Stoneware Cup & Saucer** duas vezes pela loja: o botão diz 1, a gaveta diz "(2 items)".
2. **Ache os três números.** `Header.tsx`, `CartDrawer.tsx` e `CartPage.tsx` mostram cada um uma contagem.
3. **Compare as fontes.** A gaveta e a página usam `selectCartCount`, de `client/src/store/selectors.ts`; o cabeçalho usa o tamanho de `selectCartItems`.
4. **Use o seletor também no cabeçalho:**

   ```tsx
   import { selectCartCount } from '../store/selectors.ts';

   const count = useAppSelector(selectCartCount);
   ```

   O texto do botão e o nome acessível dele ("Cart, 2 items") vêm os dois de `count`, então os dois ficam certos.

A referência também acrescenta um teste de regressão, `client/src/components/Header.count.test.tsx`: um carrinho de quatro unidades em três linhas mostra 4 no cabeçalho, o cabeçalho concorda com a página do carrinho, e uma quantidade que cresce numa linha existente é contada.

Depois rode `npm test`, teste a loja de novo e mova o cartão para **In QA**.
