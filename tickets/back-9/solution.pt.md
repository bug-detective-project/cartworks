# Solução: Acrescentar, preencher, exigir, apagar

**O que faltava.** A tabela `addresses` guardava cada endereço numa linha de texto, e o `addressRepository` escondia isso do resto da loja separando a linha a cada leitura. O trabalho tem três partes: uma migração que muda a tabela **e leva junto as linhas que existem**, a entidade que descreve a tabela nova, e o repositório sem a separação.

## Passo a passo

1. **Olhe primeiro os dados:** `psql "$DATABASE_URL" -c "select id, label, line from addresses order by id"`. Linhas com complemento têm quatro partes entre vírgulas, linhas sem têm três.
2. **Crie a migração**, `server/src/migrations/1764300000000-SplitAddress.ts`. O timestamp no nome a coloca depois da primeira:

   ```ts
   import type { MigrationInterface, QueryRunner } from 'typeorm';
   import { joinAddressLine, splitAddressLine } from '../addressRepository.ts';

   export class SplitAddress1764300000000 implements MigrationInterface {
     name = 'SplitAddress1764300000000';

     async up(queryRunner: QueryRunner): Promise<void> {
       await queryRunner.query(
         `ALTER TABLE "addresses" ADD "street" text, ADD "unit" text, ADD "city" text, ADD "state" text, ADD "zip" text`,
       );
       const rows: { id: number; line: string }[] = await queryRunner.query(`SELECT "id", "line" FROM "addresses"`);
       for (const row of rows) {
         const { street, unit, city, state, zip } = splitAddressLine(row.line);
         await queryRunner.query(
           `UPDATE "addresses" SET "street" = $1, "unit" = $2, "city" = $3, "state" = $4, "zip" = $5 WHERE "id" = $6`,
           [street, unit, city, state, zip, row.id],
         );
       }
       for (const column of ['street', 'city', 'state', 'zip']) {
         await queryRunner.query(`ALTER TABLE "addresses" ALTER COLUMN "${column}" SET NOT NULL`);
       }
       await queryRunner.query(`ALTER TABLE "addresses" DROP COLUMN "line"`);
     }
   ```

   A ordem é o ponto. As colunas nascem opcionais, porque as linhas que existem ainda não têm o que colocar ali. Elas são preenchidas. Só então as quatro obrigatórias viram `NOT NULL`, e só então a coluna antiga sai. O `splitAddressLine` já cuida do complemento que falta (`null`) e dos espaços sobrando.
3. **Escreva o caminho de volta**, o `down`: acrescente `line` opcional, preencha com `joinAddressLine(row)`, torne `NOT NULL`, apague as cinco colunas. Os mesmos quatro movimentos, espelhados.
4. **Registre** em `server/src/migrations/index.ts`: `export const MIGRATIONS = [Init1764200000000, SplitAddress1764300000000];`.
5. **Rode nos dados que você tem:** `npm run db:migrate`, depois `psql "$DATABASE_URL" -c "select * from addresses order by id"`. Conte as linhas, e olhe uma sem complemento.
6. **Descreva a tabela nova na entidade**, `server/src/entities/Address.ts`: no lugar de `line`, `street`, `city`, `state` e `zip` como `@Column({ type: 'text' })`, e `unit` como `@Column({ type: 'text', nullable: true }) unit!: string | null;`.
7. **Tire a separação do repositório**, `server/src/addressRepository.ts`: o `fields(input)` devolve `label`, `street`, `unit: input.unit ?? null`, `city`, `state` e `zip`; `listFor`, `create` e `update` devolvem as linhas como o banco entrega. `SavedAddress` e `saved(...)` ficam sem uso, e o `addressView`, em `server/src/views.ts`, recebe um `Address`.
8. **Confira os dois caminhos:** `npm run db:reset` (a loja de exemplo, montada do zero pelas duas migrações) e `npm test` (um teste compara as entidades com o que as migrações constroem).

A referência também acrescenta um teste de regressão, `server/src/addressSplit.test.ts`: um banco na primeira migração, com uma linha com complemento, uma sem e uma com espaços sobrando, passa pela migração e sai com as partes certas e sem `line`; e reverter traz as linhas de volta.

Depois abra **Profile and addresses** no site e mova o cartão para **In QA**.
