# Solução: Recuse o nome que falta no lugar por onde ele entra

**Causa raiz.** A `POST /api/auth/register` transformava um nome só de espaços em "sem nome" (`name.trim() || null`) e criava a conta mesmo assim, e a coluna `users.name` aceitava `NULL`. Depois, em vez de fechar essa porta, três views foram ensinadas a responder "Customer" quando o nome faltava (`userView`, `reviewAuthor`, `orderView`). As telas ficaram bonitas e as contas sem nome continuaram sendo criadas.

## Passo a passo

1. **Reproduza** com o `curl` do ticket: 201, e o nome na resposta é "Customer".
2. **Compare com o banco:** `psql "$DATABASE_URL" -c "select id, email, name from users order by id desc limit 3"`. O nome da linha nova é `NULL`. A palavra "Customer" é acrescentada quando o dado sai do servidor.
3. **Ache onde o dado nasce errado.** Em `server/src/routes/auth.ts`:

   ```ts
   // A name of spaces only is no name: the account is created without one.
   const trimmed = name.trim() || null;
   ```

4. **Recuse ali**, antes de conferir o e-mail e antes de gravar qualquer coisa:

   ```ts
   // The contract asks for one character; a name of spaces only has none worth keeping.
   const trimmed = name.trim();
   if (trimmed === '') {
     throw new UnprocessableError({ name: 'Enter your name' });
   }
   ```

   O `UnprocessableError` é o 422 com `fields` que os formulários já sabem mostrar. Importe-o de `../errors.ts`.
5. **Faça o banco recusar também.** Em `server/src/entities/User.ts`, `name` volta a ser `@Column({ type: 'text' }) name!: string;`, e em `server/src/migrations/1764200000000-Init.ts` a coluna volta a ser `"name" text NOT NULL`. Rode `npm run db:reset` para reconstruir o seu banco com isso. Agora uma rota que esquecer a conferência recebe um erro do PostgreSQL em vez de gravar em silêncio uma conta sem nome.
6. **Tire o disfarce.** Com `name` tipado como `string` de novo, os três `?? 'Customer'` em `server/src/views.ts` e `server/src/orders.ts` não têm mais o que cobrir: apague-os (e `reviewAuthor` e `reviewView` voltam a receber `string`).

A referência também acrescenta um teste de regressão, `server/src/routes/registerName.test.ts`: nomes de espaços, de um tab e de uma quebra de linha são recusados no campo e não criam nada, nenhuma conta gravada fica sem nome, ninguém é listado como "Customer", e um nome de verdade é guardado sem os espaços em volta.

Depois rode `npm test`, repita o `curl` e mova o card para **In QA**.

> A loja está na versão 1.0 e o banco dela é reconstruído a partir da primeira migração, por isso a coluna é corrigida ali. Numa loja com dados que não dá para reconstruir, a mudança seria uma migração **nova**, escrita depois de decidir o que fazer com as linhas que já estão sem nome. O CW-209 é exatamente sobre esse tipo de mudança.
