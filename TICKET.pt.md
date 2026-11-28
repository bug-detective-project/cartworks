# CW-106: Trazer a lógica de cupom de três telas para um hook

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Tarefa |
| Status | A fazer |
| Prioridade | Média |
| Relator | Nora Whitfield (Operação da loja) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (gaveta do carrinho, página do carrinho, checkout) |
| Rótulos | `cupons`, `refatoração`, `hooks` |
| Sprint | CW Sprint 1 |
| Criado em | 26/11/2026 09:15 |

## Descrição

Três telas deixam o cliente usar um cupom: a gaveta do carrinho, a página do carrinho e o checkout. Cada uma tem a própria cópia da mesma lógica: guardar a mensagem de recusa, aplicar um código perguntando ao servidor, remover o cupom. As três cópias foram coladas uma da outra e depois renomeadas, então parecem diferentes e fazem o mesmo.

Isso nos custa toda vez que os cupons mudam. No mês passado mudamos o texto de um erro e consertamos em dois dos três lugares. Eu gostaria que as três telas dividissem uma lógica só antes de mexermos em cupom de novo.

**Isto não é um bug.** Nada do que o cliente vê deve mudar: mesmo campo, mesmo botão, mesmas mensagens, mesmo comportamento em todas as telas. Só o código muda de lugar.

## O que construir

Um hook do React, `useCoupon`, em `client/src/hooks/useCoupon.ts`, que guarda tudo o que as três cópias repetem:

| Ele entrega | O que é |
| --- | --- |
| `code` | O cupom do carrinho, ou `null` |
| `error` | Por que o último código tentado foi recusado, ou `null` |
| `pending` | `true` enquanto o servidor confere um código |
| `apply(code)` | Confere o código com o servidor e o guarda no carrinho quando aceito |
| `remove()` | Tira o cupom do carrinho e limpa a recusa |

A gaveta, a página do carrinho e o checkout passam a usar o hook no lugar da própria cópia. Se chamam o hook direto ou por um componente que as três compartilham, fica a seu critério.

## Onde estão as cópias

- `client/src/components/CartDrawer.tsx`
- `client/src/pages/CartPage.tsx`
- `client/src/pages/CheckoutPage.tsx`

## Critérios de aceite

- [ ] `client/src/hooks/useCoupon.ts` existe e exporta um hook chamado `useCoupon`.
- [ ] Esse hook é o único código que pede ao servidor para conferir um cupom: nenhum componente, página ou outro hook chama `validateCoupon` (a função de `client/src/api/cart.ts`).
- [ ] Nas três telas, aplicar um código válido o mostra como aplicado; um código recusado mostra o motivo do servidor abaixo do campo, anunciado como alerta; **Remove** traz o campo de volta, vazio.
- [ ] Um código vazio mostra "Enter a coupon code" sem perguntar ao servidor.
- [ ] Um código aplicado numa tela é o cupom das outras duas.
- [ ] Todos os testes existentes continuam passando. Nenhum comportamento muda.

## Ambiente

- CartWorks 1.0

## Atividade

**Daniel Reyes** · 26/11/2026 09:50
> Por mim tudo bem, desde que a promoção do fim de semana não perceba. WELCOME10 e COZY15 são os dois códigos que os clientes mais usam; teste os dois antes de enviar.
