# Solução: O formulário dá aos campos os nomes do contrato

**Causa raiz.** O contrato chama o campo de `zip`, e o servidor o recusa por esse nome: `{ "fields": { "zip": "We don't deliver to ZIP code 99501 yet…" } }`. O formulário do checkout registra o mesmo input como `zipCode`. Quando a resposta chega, o checkout chama `setError('zip', …)`, com um cast (`field as keyof ShippingValues`) que deixa o TypeScript quieto. O React Hook Form guarda o erro em `zip`; o input mostra `errors.zipCode`. A mensagem não tem onde aparecer.

## Passo a passo

1. **Reproduza** com o ZIP code `99501`: nada acontece na tela.
2. **Leia a resposta** na aba de rede do navegador, ou com o `curl` do ticket: status 422, a mensagem em `fields.zip`.
3. **Siga a resposta no client.** Em `CheckoutPage.tsx`, o `catch` percorre `error.fields` e chama `setError`. O input do ZIP é `register('zipCode')` e lê `formState.errors.zipCode`.
4. **Use os nomes do contrato no formulário.** Em `client/src/forms/schemas.ts`:

   ```ts
   export const shippingSchema = z.object({
     name: z.string().trim().min(1, 'Enter the name of who receives the order').max(80, 'Use at most 80 characters'),
     ...addressParts,
     paymentPlan: z.enum(['full', 'pay_in_4']),
   });
   ```

   O `addressParts` já tem `street`, `unit`, `city`, `state` e `zip`, o mesmo objeto que os endereços salvos usam.
5. **Reaproveite as peças compartilhadas no checkout**, como a página da conta faz: o componente `AddressFields` para os cinco inputs, e o `applyServerErrors` para colocar cada mensagem no lugar:

   ```tsx
   const FIELDS = ['name', 'street', 'unit', 'city', 'state', 'zip'] as const;
   // …
   const message = applyServerErrors(error, setError, FIELDS);
   if (message) {
     setProblem({ message, cart: error instanceof ApiError && error.fields.items !== undefined });
   }
   // …
   <AddressFields register={register} errors={formState.errors} />
   ```

   O `applyServerErrors` é tipado pelos nomes dos campos: com `zipCode` no formulário, ele não teria compilado. O que não tem campo no formulário volta como mensagem para o aviso do topo.
6. **Envie o endereço como está**: com `zip` no formulário, o mapeamento `zip: zipCode` do envio desaparece.

A referência também acrescenta um teste de regressão, `client/src/checkoutZip.test.tsx`: o erro de ZIP do servidor aparece no campo do ZIP, o endereço sai com os nomes do contrato, e os outros campos do endereço também mostram os seus erros.

Depois rode `npm test`, teste o `99501` de novo e mova o cartão para **In QA**.
