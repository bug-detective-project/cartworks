# CW-202: As quatro parcelas do Pay in 4 não somam o total do pedido

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Nora Whitfield (Operação da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (pagamentos) |
| Rótulos | `api`, `pay-in-4`, `dinheiro` |
| Sprint | CW Sprint 1 |
| Criado em | 24/11/2026 08:50 |

## Descrição

Uma cliente que comprou um bule com **Pay in 4** somou as quatro parcelas e nos escreveu: o pedido diz **$73.29** e o cronograma são quatro parcelas de **$18.32**, que dão **$73.28**. Ela perguntou qual dos dois números vamos cobrar.

Passei pelos pedidos deste mês pagos em quatro. A maioria está errada em um centavo, alguns em dois, e alguns estão um centavo **acima** do total. Os que têm total divisível por quatro estão certos.

A contabilidade fecha o mês comparando o que foi cobrado com os totais dos pedidos. Cada um desses precisa ser explicado na mão.

A regra que combinamos quando lançamos o Pay in 4: quatro parcelas, de duas em duas semanas, a primeira no dia do pedido. Quando o total não divide por quatro, os centavos que sobram vão na **primeira** parcela, e as outras três são iguais.

## Passos para reproduzir

1. Adicione um **Cast Iron Teapot** ao carrinho e abra o checkout (entre como `jordan.blake@example.com`, senha `cartworks-demo`).
2. Escolha **Pay in 4** e leia os quatro valores e o total.

Ou, no terminal do VS Code, com o app rodando (o id do bule vem de `curl http://localhost:3001/api/products/cast-iron-teapot`):

```sh
curl -H 'Content-Type: application/json' -d '{"items":[{"productId":14,"quantity":1}]}' http://localhost:3001/api/cart/quote
```

## Resultado esperado

- Total de `7329` centavos; parcelas de `1833`, `1832`, `1832` e `1832`.

## Resultado atual

- Total de `7329` centavos; quatro parcelas de `1832`, que somam `7328`.

## Critérios de aceite

- [ ] As quatro parcelas sempre somam o total do pedido, até o centavo, na cotação e no pedido gravado.
- [ ] As três últimas parcelas são iguais, e a primeira leva os centavos que sobram (nunca mais de 3 centavos acima das outras).
- [ ] Um total que divide por quatro dá quatro parcelas iguais, como hoje.
- [ ] Os valores continuam em centavos inteiros: sem frações.
- [ ] As datas de vencimento não mudam: o dia do pedido e de duas em duas semanas depois.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Daniel Reyes** · 24/11/2026 09:20
> Um total de 1 centavo seriam parcelas de 1, 0, 0 e 0. Ninguém vai pedir isso nunca, mas mostra para que lado a regra vai.
