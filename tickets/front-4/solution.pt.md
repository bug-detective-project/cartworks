# Solução: Volte para onde o visitante ia

**Causa raiz.** A guarda das páginas protegidas faz a parte dela: a `RequireAuth` manda o visitante para `/signin` e passa o endereço que ele queria no estado da navegação (`from`). A tela de login lê o `from`, mostra o aviso que promete o checkout e depois o ignora: quando o login dá certo, ela navega sempre para `/`.

## Passo a passo

1. **Reproduza.** Como visitante com algo no carrinho, clique em **Checkout** e entre: a página inicial abre.
2. **Siga o redirecionamento.** Em `client/src/components/RequireAuth.tsx`, o visitante é mandado para `/signin` com `state={{ from: location.pathname + location.search }}`.
3. **Leia a tela de login.** A `client/src/pages/SignInPage.tsx` tira o `from` de `useLocation().state`. Ele é usado para o aviso e em mais nenhum lugar.
4. **Use o valor na navegação:**

   ```tsx
   dispatch(signedIn(await signIn(values)));
   await navigate(from ?? '/', { replace: true });
   ```

   Sem destino (o visitante clicou em **Sign in** no cabeçalho), o `from` é undefined e a loja abre, como antes. O `replace: true` coloca o destino no lugar da tela de login no histórico do navegador, então o Voltar não retorna a um formulário que o cliente já preencheu.

A referência também acrescenta um teste de regressão, `client/src/signinReturn.test.tsx`: de volta ao checkout com o carrinho, de volta a um pedido aberto por um link, de volta ao checkout com o que foi digitado quando a sessão acabou no meio, e a loja quando não havia destino.

Depois rode `npm test`, refaça o caminho do ticket e mova o cartão para **In QA**.
