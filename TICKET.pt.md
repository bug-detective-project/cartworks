# CW-101: O botão do carrinho no cabeçalho e a página do carrinho mostram números diferentes

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Média |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (cabeçalho, carrinho) |
| Rótulos | `carrinho`, `cabeçalho`, `estado` |
| Sprint | CW Sprint 1 |
| Criado em | 24/11/2026 09:40 |

## Descrição

Uma cliente nos mandou uma captura de tela hoje cedo. Ela tinha uma panela e duas xícaras no carrinho. A página do carrinho dizia **3 items**. O botão preto do carrinho, no topo da mesma página, dizia **2**.

Tentei aqui e deu a mesma coisa. Com uma unidade de cada produto os dois números batem; assim que um produto tem quantidade dois ou mais, o botão do topo mostra menos que a página. A gaveta que abre por esse botão diz "(3 items)", como a página.

O cliente lê o botão como "quantas coisas estou comprando". Dois deles perguntaram ao suporte se um item tinha sido tirado do pedido.

## Passos para reproduzir

1. Abra a loja e clique em **Add** em **Stoneware Cup & Saucer** duas vezes.
2. Olhe o botão do carrinho no cabeçalho.
3. Clique nele: a gaveta abre. Leia o título dela.
4. Clique em **View cart** e leia a linha abaixo de "Your cart".

## Resultado esperado

- O botão diz **2** (o nome acessível dele é "Cart, 2 items").
- A gaveta diz "Your cart (2 items)" e a página do carrinho diz "2 items".

## Resultado atual

- O botão diz **1** ("Cart, 1 item").
- A gaveta e a página do carrinho dizem 2 items.

## Critérios de aceite

- [ ] O cabeçalho, a gaveta e a página do carrinho mostram sempre o mesmo número para o mesmo carrinho.
- [ ] O número é quantas unidades há no carrinho: duas xícaras e uma panela são 3.
- [ ] O cabeçalho acompanha o carrinho na hora quando uma quantidade muda na página do carrinho.
- [ ] Uma unidade aparece como "1 item"; um carrinho vazio, como "0 items".

## Ambiente

- CartWorks 1.0
- Qualquer navegador

## Atividade

**Nora Whitfield** · 24/11/2026 10:15
> Confirmado aqui também. Os pedidos em si estão certos: as quantidades, os totais e o estoque batem com o que o cliente comprou. É só o número do botão.
