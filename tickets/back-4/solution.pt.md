# Solução: Copie os três campos, não a requisição

**Causa raiz.** A `PATCH /api/me` conferia os três campos que a página do perfil envia e depois copiava o corpo inteiro para a conta: `Object.assign(user, changes)`. A API aceita campos que o contrato não nomeia, então uma requisição com `"role": "owner"` colocava esse valor na conta como qualquer outro, e o `users.save` gravava. Isso se chama atribuição em massa (mass assignment): o cliente decide quais colunas são gravadas.

## Passo a passo

1. **Reproduza** com os três comandos `curl` do ticket: o perfil volta como owner e o admin abre.
2. **Leia a rota** em `server/src/routes/me.ts`. `changes` é o `req.body`, tipado como `{ name?, email?, phone? }`. O tipo descreve o que o código espera; ele não remove o que o cliente realmente enviou.
3. **Leia só o que pode mudar**, e atribua campo por campo:

   ```ts
   router.patch('/me', async (req, res) => {
     const user = currentUser(res);
     // Only these three may be changed here. The body is never copied onto the account: its role,
     // its id and its password hash are not the customer's to send.
     const { name, email, phone } = req.body as { name?: string; email?: string; phone?: string | null };
     if (name !== undefined) {
       const trimmed = name.trim();
       if (trimmed === '') {
         throw new UnprocessableError({ name: 'Enter your name' });
       }
       user.name = trimmed;
     }
     if (email !== undefined) {
       const address = email.trim().toLowerCase();
       if (await users.existsBy({ email: address, id: Not(user.id) })) {
         throw new ConflictError(FIELDS_MESSAGE, { email: 'An account with this email already exists' });
       }
       user.email = address;
     }
     if (phone !== undefined) {
       user.phone = phone?.trim() || null;
     }
     res.json(userView(await users.save(user)));
   });
   ```

   Nada mais percorre o corpo. Um campo que não é um dos três nunca é olhado.
4. **Confira o outro lado.** Os papéis continuam mudando pela `PUT /api/admin/users/:id/role`, que só o dono pode chamar.

A referência também acrescenta um teste de regressão, `server/src/routes/profileRole.test.ts`: um papel na requisição não muda nada e o admin continua fechado, um id e um hash de senha também não são aceitos, e nome, e-mail e telefone continuam mudando.

Depois rode `npm test`, repita os comandos `curl` e mova o cartão para **In QA**. Se você promoveu uma conta enquanto testava, `npm run db:reset` traz a loja de exemplo de volta.
