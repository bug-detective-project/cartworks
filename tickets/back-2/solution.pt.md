# Solução: Divida em centavos inteiros e dê um destino ao resto

**Causa raiz.** A `installments`, em `server/src/money.ts`, fazia cada parcela valer `Math.round(totalCents / 4)`. Arredondar cada parte em separado não preserva a soma: as frações arredondadas para baixo (ou para cima) quatro vezes simplesmente se perdem. Um total de 7329 dá quatro parcelas de 1832, um centavo a menos; um total de 7331 dá quatro de 1833, um centavo a mais.

## Passo a passo

1. **Reproduza.** Cote um bule: total 7329, parcelas 1832 × 4.
2. **Ache onde as parcelas são feitas.** A cotação (`server/src/pricing.ts`) e o pedido chamam os dois `installments(totalCents, placedOn)`, em `server/src/money.ts`.
3. **Faça a divisão com inteiros** e coloque o resto num lugar definido:

   ```ts
   export function installments(totalCents: number, placedOn: string): InstallmentPlan[] {
     const each = Math.floor(totalCents / INSTALLMENTS);
     const left = totalCents - each * INSTALLMENTS;
     return Array.from({ length: INSTALLMENTS }, (_, index) => ({
       sequence: index + 1,
       dueOn: addDays(placedOn, index * INSTALLMENT_INTERVAL_DAYS),
       amountCents: index === 0 ? each + left : each,
     }));
   }
   ```

   `each` é o piso, então `left` é 0, 1, 2 ou 3 centavos, e os quatro valores somam `4 * each + left = totalCents` por construção.
4. **Confira os extremos.** 20000 dá 5000 × 4; 7329 dá 1833, 1832, 1832, 1832; 1 dá 1, 0, 0, 0.

Nada mais muda: as datas estavam certas, e a cotação e o pedido recebem os valores novos porque usam essa função.

A referência também acrescenta um teste de regressão, `server/src/installmentsSum.test.ts`: as parcelas somam o total para uma lista de totais, os centavos que sobram ficam na primeira, e a cotação e o pedido gravado de um bule somam 7329.

Depois rode `npm test`, cote o bule de novo e mova o cartão para **In QA**. Os pedidos gravados antes do conserto continuam com as parcelas com que foram criados; `npm run db:reset` monta a loja de exemplo de novo com as certas.
