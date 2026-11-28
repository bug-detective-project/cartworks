# CW-102: Com a loja aberta em duas abas, uma aba apaga o que a outra adicionou

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (carrinho, armazenamento do navegador) |
| Rótulos | `carrinho`, `armazenamento`, `abas` |
| Sprint | CW Sprint 1 |
| Criado em | 24/11/2026 14:05 |

## Descrição

Três clientes escreveram esta semana dizendo que um item "sumiu" do carrinho antes de pagarem. Os três estavam com a loja aberta em mais de uma aba: comparam dois produtos lado a lado, adicionam um em cada aba e vão para o checkout.

Consigo reproduzir sempre. Abra a loja em duas abas. Adicione uma panela na primeira aba. Vá para a segunda, sem recarregar, e adicione uma xícara. Agora o carrinho tem só a xícara: a panela sumiu, nas duas abas depois de recarregar.

A segunda aba também nunca percebe o que a primeira fez: o botão do carrinho dela fica em 0 até a página ser recarregada.

## Passos para reproduzir

1. Abra a loja em duas abas da mesma janela do navegador.
2. Na primeira aba, clique em **Add** em **Enameled Dutch Oven, 5.5 qt**. O botão do carrinho dela mostra 1.
3. Troque para a segunda aba. Não recarregue. O botão do carrinho dela ainda mostra 0.
4. Na segunda aba, clique em **Add** em **Stoneware Cup & Saucer**.
5. Abra a página do carrinho em qualquer das abas (recarregue se já estava aberta).

## Resultado esperado

- No passo 3, a segunda aba já mostra 1 no botão do carrinho.
- No passo 5, o carrinho tem a panela e a xícara.

## Resultado atual

- No passo 3, a segunda aba mostra 0.
- No passo 5, o carrinho tem só a xícara.

## Critérios de aceite

- [ ] Um item adicionado numa aba continua no carrinho depois que outra aba, aberta antes, adiciona um item diferente.
- [ ] Uma aba mostra o que outra adicionou ou removeu sem recarregar: o botão do carrinho, a gaveta e a página do carrinho.
- [ ] Uma aba acompanha outra que esvaziou o carrinho.
- [ ] Uma aba sozinha continua funcionando como hoje: o carrinho sobrevive a um recarregamento.

## Ambiente

- CartWorks 1.0
- Qualquer navegador, duas abas ou duas janelas do mesmo perfil

## Atividade

**Nora Whitfield** · 24/11/2026 14:40
> Conferi dois desses pedidos. O que foi pago bate com o carrinho que sobrou, então nada foi cobrado errado; eles só compraram menos do que queriam. O carrinho fica guardado no navegador, não no nosso servidor, então do meu lado não há o que olhar.
