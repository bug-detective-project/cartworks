# CW-210: Construir o pedido de devolução

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | História |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (pedidos, devoluções) |
| Rótulos | `api`, `devoluções`, `pedidos`, `endpoint` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 16:40 |

## Descrição

Os clientes pedem para devolver itens por e-mail. Eu copio cada caso para uma planilha, calculo o reembolso na mão e aviso a Nora.

As telas para isso estão prontas: o botão **Request a return** num pedido entregue, o diálogo em que o cliente escolhe os itens, e a decisão da equipe no admin da loja. O botão responde "Not found": o pedido de devolução em si nunca foi construído no servidor.

Por favor, construam. O Daniel e eu escrevemos o que combinamos, logo abaixo. É curto, e tenho certeza de que não cobre todos os casos. Onde não diz nada, façam o que uma loja esperaria e o que o resto da API já faz.

## O que já existe

- O contrato descreve a operação: `requestReturn`, `POST /api/orders/{id}/returns`, em `server/openapi.yaml`, com o corpo, a resposta e os status (201, 401, 404, 409, 422). O site já chama (`client/src/api/orders.ts`).
- As tabelas e as entidades existem: `ReturnRequest` e `ReturnItem` (`server/src/entities/`). A loja de exemplo tem dois pedidos de devolução. O `returnView`, em `server/src/orders.ts`, é o formato da resposta.
- O `server/src/returns.ts` tem o `refundCents(item, returned)`: o que a loja devolve por algumas unidades de uma linha de um pedido.
- Um pedido já diz o que está livre para devolver: o `heldByReturns(order)`, em `server/src/orders.ts`, conta as unidades que as devoluções seguram, e cada item de um pedido responde o seu `returnableQuantity`.
- O lado da equipe está construído: a `PATCH /api/admin/returns/:id` aprova ou recusa (`server/src/routes/admin.ts`). Uma aprovação devolve as unidades ao estoque.
- O `server/src/clock.ts` tem `today()` e `daysBetween`; o `server/src/errors.ts` tem os erros que as rotas lançam.

## A especificação

1. **Quem pede.** O cliente que fez o pedido, logado.
2. **Quando.** Depois que o pedido é entregue, por 30 dias contados da entrega, o 30º dia incluído.
3. **O quê.** Um ou mais itens do pedido, cada um com uma quantidade, e um motivo.
4. **O reembolso.** Para cada item, o que o `refundCents` diz: o preço das unidades, menos a parte do cupom que essas unidades carregaram, mais o imposto sobre o resultado. O frete não é devolvido. As devoluções de um pedido nunca prometem, juntas, mais do que o cliente pagou pelos produtos (o subtotal, menos o desconto, mais o imposto).
5. **Depois.** A devolução espera a equipe (`requested`). A equipe aprova ou recusa no admin da loja.

| Caso | Resposta |
| --- | --- |
| Ninguém está logado | **401** |
| O pedido não é deste cliente (a equipe da loja incluída) | **404**, como para um pedido que não existe |
| O pedido ainda não foi entregue | **409**, com um `error` que o cliente consegue ler |
| Mais de 30 dias desde a entrega | **409**, com um `error` que diz os 30 dias |
| Nos outros casos | **201**, a devolução: `status` `requested`, `requestedOn` hoje, `decidedOn` nulo, os `items` e o `refundCents` |

Um exemplo do reembolso: o pedido de hoje da Maya tem duas xícaras de $22.00 e o cupom WELCOME10. Depois de entregue, uma xícara devolve **$21.19**: $22.00, menos $2.20 do cupom, mais $1.39 de imposto.

## Como conferir

Na loja de exemplo, o **Wool Throw Blanket** da Maya (pedido 4, item 5) foi entregue há 20 dias. No terminal do VS Code, com o app rodando:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/orders/4
curl -i -b jar -H 'Content-Type: application/json' -d '{"items":[{"orderItemId":5,"quantity":1}],"reason":"Not what I expected"}' http://localhost:3001/api/orders/4/returns
```

Ou entre como `maya.thompson@example.com` (senha `cartworks-demo`), abra **My orders**, o pedido com a manta, e clique em **Request a return**. Depois entre como `nora@alderandfinch.example` e decida em **Admin**.

O `npm run db:reset` traz a loja de exemplo de volta sempre que você quiser tentar de novo.

## Critérios de aceite

- [ ] A `POST /api/orders/:id/returns` cria a devolução, como o contrato descreve, para o cliente de um pedido entregue dentro dos 30 dias.
- [ ] O pedido passa a mostrar a devolução, e as unidades pedidas deixam de estar livres para devolver. A equipe consegue aprovar ou recusar no admin da loja, como faz com as devoluções da loja de exemplo.
- [ ] Cada caso da tabela recebe a sua resposta.
- [ ] O reembolso segue a especificação, cupom incluído ($21.19 por uma xícara do pedido de hoje da Maya), e as devoluções de um pedido nunca somam mais do que foi pago pelos produtos dele.
- [ ] Um pedido de devolução que a loja não pode aceitar é recusado, com 409 ou 422, e não cria nada. A especificação não lista todos esses casos.
- [ ] O botão **Request a return** funciona na página do pedido.

## Ambiente

- CartWorks 1.0

## Atividade

**Nora Whitfield** · 27/11/2026 17:05
> Bons casos para testar na loja de exemplo: o bule da Maya foi entregue há 41 dias, os pratos do Jordan ainda estão a caminho, e a panela da Hannah já tem uma devolução esperando por mim.

**Daniel Reyes** · 27/11/2026 17:20
> No mês passado um cliente mandou dois e-mails sobre a mesma xícara e quase recebeu dois reembolsos. O que a gente construir não pode facilitar isso.
