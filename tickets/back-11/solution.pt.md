# Solução: Responda o que o contrato prometeu

**Causa raiz.** Duas rotas foram alteradas pensando numa tela e sem olhar o contrato (`server/openapi.yaml`). O resumo do dia formatava as vendas como texto em dólares, onde o contrato diz `Cents`, um número inteiro. A rota da senha respondia a uma senha atual errada com 200 e um corpo próprio, onde o contrato diz 422 com `fields`. Todo cliente escrito contra o contrato passou a ler errado: o admin da loja formatava "252.94" como se fossem centavos ($2.53), e a página da conta tomava o 200 por sucesso.

## Passo a passo

1. **Leia primeiro o contrato.** Em `server/openapi.yaml`, a `adminSummary` responde `AdminSummary`, cujo `salesTodayCents` é `Cents` (`type: integer`). A `changePassword` tem três respostas: 204, 401 e 422.
2. **Compare com o servidor**, usando os comandos `curl` do ticket: `"salesTodayCents":"252.94"`, e `HTTP/1.1 200 OK` com `{"changed":false,…}`.
3. **Conserte o resumo** em `server/src/routes/admin.ts`:

   ```ts
   res.json({
     salesTodayCents: Number(sales?.total ?? 0),
   ```

   O banco já soma centavos inteiros. Nada é dividido, arredondado ou formatado no servidor: o `formatMoney` do cliente faz isso, a partir de centavos.
4. **Conserte a recusa** em `server/src/routes/me.ts`:

   ```ts
   if (!(await verifyPassword(currentPassword, user.passwordHash))) {
     throw new UnprocessableError({ currentPassword: 'This is not your current password' });
   }
   ```

   O `UnprocessableError` já está importado ali. O tratador de erros do app o envia como 422 com `{ error, fields }`, o único formato de erro do contrato, e o formulário da senha mostra `fields.currentPassword` embaixo do campo sem nenhuma mudança no cliente.
5. **Confira as telas:** o Admin mostra **Sales today $252.94**; a página da conta marca a senha atual e não diz mais que ela foi trocada.

A referência também acrescenta um teste de regressão, `server/src/routes/contractAnswers.test.ts`, que confere as duas respostas contra o próprio contrato (`expectContract`): as vendas em centavos inteiros e iguais aos pedidos do dia, o 422 no campo com a senha inalterada, e o 204 sem corpo quando a senha muda de fato.

Depois rode `npm test`, repita os comandos `curl` e mova o cartão para **In QA**.
