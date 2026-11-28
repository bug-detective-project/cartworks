# CW-104: Depois do login, o cliente cai na página inicial em vez do checkout

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Nora Whitfield (Operação da loja) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (login, páginas protegidas) |
| Rótulos | `login`, `checkout`, `navegação` |
| Sprint | CW Sprint 1 |
| Criado em | 25/11/2026 11:20 |

## Descrição

Os nossos números mostram muitos clientes que chegam à tela de login vindos do checkout e nunca terminam o pedido. Fiz o caminho eu mesma e acho que sei por quê.

Como visitante, encho o carrinho e clico em **Checkout**. A loja pede para eu entrar, com um aviso: "Sign in to finish your order. You will go straight back to checkout, and your cart stays as it is." Eu entro, e estou na **página inicial**. O carrinho continua lá, no botão do topo, mas nada me diz isso. Parece que o pedido se perdeu.

O mesmo acontece com o link de um pedido num dos nossos e-mails: abro, entro na conta e caio na página inicial em vez do pedido.

## Passos para reproduzir

1. Sem entrar na conta, adicione qualquer produto ao carrinho e abra a página do carrinho.
2. Clique em **Checkout**. A tela de login abre, com o aviso sobre voltar ao checkout.
3. Entre como `maya.thompson@example.com`, com a senha `cartworks-demo`.

## Resultado esperado

- O checkout abre, com o carrinho como estava.

## Resultado atual

- A página inicial abre.

## Critérios de aceite

- [ ] Um visitante mandado para o login a partir do checkout cai no checkout depois de entrar, com o carrinho intacto.
- [ ] Um visitante mandado para o login a partir de qualquer página que precisa de conta (meus pedidos, um pedido, a conta, o admin da loja) cai nessa página.
- [ ] Um visitante que abriu a tela de login por conta própria (o link **Sign in**) cai na loja.
- [ ] Apertar Voltar depois de entrar não mostra a tela de login de novo.

## Ambiente

- CartWorks 1.0
- Qualquer navegador

## Atividade

**Leo Marchetti** · 25/11/2026 11:50
> Bate com o que os clientes me dizem: "entrei na conta e o meu pedido sumiu". Não sumiu, eles só não sabiam onde clicar.
