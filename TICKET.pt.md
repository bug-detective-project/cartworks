# CW-105: Um ZIP code que a loja não atende não mostra erro no checkout

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (formulário do checkout) |
| Rótulos | `checkout`, `formulários`, `validação` |
| Sprint | CW Sprint 1 |
| Criado em | 25/11/2026 15:30 |

## Descrição

Uma cliente de Anchorage nos ligou: preencheu o checkout, clicou em **Place order** e nada aconteceu. Nenhuma mensagem, nenhum campo vermelho, nenhum pedido. Ela clicou onze vezes e depois telefonou.

Enviamos por transporte terrestre dentro dos Estados Unidos continentais, então não entregamos no Alasca, no Havaí nem em Porto Rico. A loja deveria dizer isso no campo do ZIP code: "We don't deliver to ZIP code 99501 yet. Check the code or use another address."

Olhei a aba de rede enquanto ela estava ao telefone. O servidor recusa o pedido, e a resposta dele traz essa frase. A tela só não mostra.

Um ZIP code com formato errado (quatro dígitos, letras) é barrado antes de qualquer envio e mostra "Enter a 5-digit ZIP code" abaixo do campo. Essa parte funciona.

## Passos para reproduzir

1. Entre como `maya.thompson@example.com` (senha `cartworks-demo`), adicione um produto ao carrinho e abra o checkout.
2. Troque o ZIP code para `99501`.
3. Clique em **Place order**.

A resposta do servidor, pelo terminal do VS Code (logado com um arquivo de cookies; use um id de produto de `curl http://localhost:3001/api/products`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"items":[{"productId":7,"quantity":1}],"paymentPlan":"full","address":{"name":"Maya Thompson","street":"214 Haywood Rd","unit":null,"city":"Asheville","state":"NC","zip":"99501"}}' http://localhost:3001/api/orders
```

## Resultado esperado

- O campo do ZIP code fica marcado e mostra, abaixo dele: "We don't deliver to ZIP code 99501 yet. Check the code or use another address."
- O cliente continua no checkout com tudo o que digitou, corrige o ZIP code e faz o pedido.

## Resultado atual

- Nada muda na tela. O pedido não é feito e nenhum motivo aparece.

## Critérios de aceite

- [ ] Quando o servidor recusa um campo do endereço, a mensagem dele aparece abaixo desse campo, e o campo é anunciado como inválido para um leitor de tela.
- [ ] Isso vale para o ZIP code e para todos os outros campos do endereço (nome, rua, cidade, estado).
- [ ] Depois de corrigir o campo, o **Place order** funciona.
- [ ] O pedido continua sendo enviado ao servidor com os nomes de campo do contrato (`zip`, e não outro nome).

## Ambiente

- CartWorks 1.0
- Qualquer navegador

## Atividade

**Nora Whitfield** · 25/11/2026 16:05
> Os endereços salvos na página da conta mostram esse mesmo tipo de erro do servidor abaixo do campo certo. O que quer que o checkout faça de diferente, é ali que eu olharia.
