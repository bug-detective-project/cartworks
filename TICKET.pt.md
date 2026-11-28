# CW-201: O cupom de primeiro pedido WELCOME10 funciona em todo pedido

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Daniel Reyes (Dono da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (cupons, carrinho, pedidos) |
| Rótulos | `api`, `cupons`, `pedidos` |
| Sprint | CW Sprint 1 |
| Criado em | 23/11/2026 17:30 |

## Descrição

O **WELCOME10** dá 10% de desconto no primeiro pedido do cliente. Ele está marcado como "one per customer" no admin da loja, e a coluna **Used** deveria ficar perto do número de clientes novos.

Este mês ela mostra quase três vezes mais usos que clientes novos. Peguei um nome da lista: o mesmo cliente usou o WELCOME10 em quatro pedidos em duas semanas.

Testei com a conta de exemplo da Maya, que já tem um pedido com WELCOME10. A página do carrinho aceitou o código, o checkout mostrou o desconto, e o pedido passou com 10% de desconto de novo.

O COZY15, que qualquer um pode usar quantas vezes quiser, está certo. São só os cupons de um uso por cliente.

## Passos para reproduzir

**Maya Thompson** (`maya.thompson@example.com`, senha `cartworks-demo`) usou o WELCOME10 no pedido de hoje.

1. Entre como Maya e adicione **Cast Iron Teapot** ao carrinho.
2. Na página do carrinho, digite `WELCOME10` em **Coupon code** e clique em **Apply**.
3. Vá para o checkout e faça o pedido.

Ou, no terminal do VS Code, com o app rodando (use o id do bule de `curl http://localhost:3001/api/products/cast-iron-teapot`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"code":"WELCOME10","items":[{"productId":14,"quantity":1}]}' http://localhost:3001/api/coupons/validate
```

## Resultado esperado

- A página do carrinho recusa o código abaixo do campo: "You have already used this coupon."
- A API responde 422 com essa mensagem no campo que levou o código.
- Nenhum pedido da Maya recebe o WELCOME10 de novo.

## Resultado atual

- O código é aceito: "WELCOME10 · 10% off", e o pedido é feito com o desconto.

## Critérios de aceite

- [ ] Um cliente que tem um pedido com um cupom de um uso por cliente é recusado ao **conferir** o código (`POST /api/coupons/validate`, 422 em `code`).
- [ ] O mesmo cliente é recusado quando o carrinho é **cotado** com ele (`POST /api/cart/quote`, 422 em `couponCode`).
- [ ] O mesmo cliente é recusado ao **fazer um pedido** com ele (`POST /api/orders`, 422 em `couponCode`), e nada é gravado.
- [ ] Um cliente que nunca usou pode usar uma vez, e é recusado nos três lugares depois disso.
- [ ] Um visitante continua podendo conferir um código e cotar com ele: visitante ainda não tem pedidos.
- [ ] Um pedido cancelado não conta como uso.
- [ ] Os cupons que não são de um uso por cliente continuam funcionando como hoje.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Nora Whitfield** · 23/11/2026 18:05
> A tabela de pedidos tem tudo o que é preciso para saber: cada pedido guarda o código do cupom que usou e o cliente dono dele. O cupom em si diz se é de um uso por cliente.
