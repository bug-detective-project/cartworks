# CW-205: Pedidos sem itens, e estoque que baixa por pedidos que foram recusados

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Altíssima |
| Relator | Nora Whitfield (Operação da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (pedidos, estoque) |
| Rótulos | `api`, `pedidos`, `estoque`, `banco` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 08:15 |

## Descrição

Duas coisas no admin da loja esta semana que deveriam ser impossíveis:

- Pedidos em **Processing** com total, cliente e endereço, e **sem itens**, ou com menos itens do que o total paga. Não consigo enviar e não sei o que o cliente queria.
- O estoque da panela baixou em duas unidades embora ninguém tenha comprado. Contamos a prateleira: as duas estão aqui.

Falei com uma das clientes. Ela tinha duas panelas e quatro prensas francesas no carrinho. Só tínhamos três prensas, então o checkout avisou "Only 3 left of French Press, 34 oz" e ela desistiu. Essa é a mensagem certa. Mas o pedido que eu vejo foi criado mesmo assim, com as duas panelas e nenhuma prensa, e as duas panelas saíram do estoque. Ela nunca foi cobrada; para ela, não existe pedido.

Todo caso que achei é um carrinho em que um item tinha esgotado na hora do checkout.

## Passos para reproduzir

A loja de exemplo tem **3** prensas francesas.

No terminal do VS Code, com o app rodando (os ids vêm de `curl http://localhost:3001/api/products`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"items":[{"productId":1,"quantity":2},{"productId":13,"quantity":4}],"paymentPlan":"full","address":{"name":"Jordan Blake","street":"502 Merrimon Ave","unit":null,"city":"Asheville","state":"NC","zip":"28804"}}' http://localhost:3001/api/orders
curl -b jar http://localhost:3001/api/orders
```

Depois olhe os pedidos no admin da loja (`nora@alderandfinch.example`) e o estoque da panela em **Products**.

## Resultado esperado

- A segunda requisição responde **409** com "Only 3 left of French Press, 34 oz".
- O Jordan tem os mesmos pedidos de antes, e o estoque da panela é o mesmo.

## Resultado atual

- A resposta é o mesmo 409, **e** o Jordan tem um pedido novo com as duas panelas e nenhuma prensa, e o estoque da panela está duas unidades menor.

## Critérios de aceite

- [ ] Quando qualquer item do carrinho não é coberto pelo estoque, nenhum pedido é gravado: nem pedido, nem linhas, nem parcelas.
- [ ] Nesse caso nenhum estoque é baixado, de nenhum item do carrinho.
- [ ] Nunca existe um pedido sem as suas linhas.
- [ ] A resposta ao cliente não muda: 409 com o item que esgotou.
- [ ] Quando dois clientes pedem as últimas unidades no mesmo instante, só um deles fica com elas.
- [ ] Um pedido com tudo em estoque é gravado como hoje.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Daniel Reyes** · 27/11/2026 08:40
> Apaguei na mão os pedidos vazios desta semana e devolvi o estoque. Por favor, não deixe isso virar a minha rotina de sexta-feira.
