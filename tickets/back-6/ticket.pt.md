# CW-206: A loja continua mostrando o preço antigo depois que ele é alterado no admin

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Daniel Reyes (Dono da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (admin da loja, cache de produtos) |
| Rótulos | `api`, `cache`, `produtos`, `redis` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 09:30 |

## Descrição

Hoje de manhã baixei o **Cast Iron Teapot** de $62.00 para $59.00 para o fim de semana. O admin da loja mostrou $59.00 na hora. A loja continuou mostrando **$62.00**, na página do produto e nas listas. Recarreguei, abri uma janela anônima, tentei no celular: $62.00. Uns cinco minutos depois mudou sozinho.

O mesmo acontece com o estoque, e quando escondo um produto: ele continua na loja por alguns minutos depois que desmarquei "Show in the shop".

A parte estranha é que o carrinho estava certo desde o primeiro segundo: com o bule no carrinho, o subtotal dizia $59.00 enquanto a página do produto, ao lado, dizia $62.00.

Em dia de promoção eu mudo vinte preços às nove em ponto. Não posso ter a loja cinco minutos atrás de mim, mostrando um preço na página e outro no carrinho.

## Passos para reproduzir

1. Abra **Cast Iron Teapot** na loja: $62.00.
2. Em outra janela, entre como `nora@alderandfinch.example` (senha `cartworks-demo`), abra **Admin**, **Products**, edite o bule e salve um preço novo.
3. Recarregue a página do produto na primeira janela.

Ou, no terminal do VS Code, com o app rodando (o id do bule vem da primeira resposta):

```sh
curl http://localhost:3001/api/products/cast-iron-teapot
curl -c jar -H 'Content-Type: application/json' -d '{"email":"nora@alderandfinch.example","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -X PATCH -H 'Content-Type: application/json' -d '{"priceCents":5900}' http://localhost:3001/api/admin/products/14
curl http://localhost:3001/api/products/cast-iron-teapot
```

## Resultado esperado

- A última requisição, e a loja, mostram `5900`.

## Resultado atual

- Mostram `6200` por até cinco minutos.

## Critérios de aceite

- [ ] Depois que a equipe altera um produto no admin, a página do produto mostra o novo preço, estoque e nome já na leitura seguinte.
- [ ] Toda listagem que inclui o produto também mostra: a loja inteira, um departamento, uma busca, qualquer ordenação e qualquer filtro.
- [ ] Um produto que a equipe esconde sai da loja na hora; mostrado de novo, volta na hora.
- [ ] A loja continua sem consultar o banco a cada visita: leituras sem mudança entre elas continuam vindo do cache.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Nora Whitfield** · 27/11/2026 09:55
> Quando um pedido leva as últimas unidades de alguma coisa, a loja mostra "Sold out" na hora. Então dá para avisar a loja. Editar um produto é que não avisa.
