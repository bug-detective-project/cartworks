# CW-203: Trocar o número no endereço de um pedido mostra o pedido de outro cliente

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Altíssima |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (pedidos) |
| Rótulos | `api`, `pedidos`, `privacidade` |
| Sprint | CW Sprint 1 |
| Criado em | 26/11/2026 10:05 |

## Descrição

Uma cliente escreveu para o suporte, preocupada. Ela estava olhando o pedido dela, num endereço que termina em `/orders/7`. Por curiosidade trocou o 7 por 6, e a loja mostrou um pedido que não é dela: o **nome, o endereço de casa, o e-mail e tudo o que outra pessoa comprou**.

Conferi com duas contas de exemplo e vale para qualquer número. Qualquer cliente logado consegue ler qualquer pedido da loja contando.

A lista em **My orders** está certa: cada cliente vê só os seus. É a página de um pedido que abre para qualquer um.

Isto tem que ser fechado antes de qualquer outra coisa esta semana.

## Passos para reproduzir

1. Entre como `jordan.blake@example.com` (senha `cartworks-demo`).
2. Abra **My orders** e clique num pedido. Veja o número no fim do endereço.
3. Troque esse número na barra de endereço por um menor e aperte Enter. Tente alguns.

Ou, no terminal do VS Code, com o app rodando:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/orders/1
```

## Resultado esperado

- Um pedido que não é do Jordan responde **404** `{ "error": "Order not found" }`, a mesma resposta de um número que nenhum pedido tem, e a página diz "Order not found".

## Resultado atual

- O pedido de outro cliente é devolvido e mostrado, com nome, e-mail e endereço.

## Critérios de aceite

- [ ] `GET /api/orders/:id` responde 404 "Order not found" a um cliente para qualquer pedido que não seja dele.
- [ ] Essa resposta é idêntica à de um pedido que não existe: não revela quais números estão em uso.
- [ ] Um cliente continua abrindo cada um dos próprios pedidos.
- [ ] A equipe da loja (staff e owner) continua abrindo qualquer pedido: o admin da loja tem link para esta página.
- [ ] Sem sessão, a resposta continua sendo 401.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Daniel Reyes** · 26/11/2026 10:20
> A Nora e eu abrimos pedidos de clientes pelo admin da loja o dia todo, por esta mesma página. O que quer que você mude, nós continuamos precisando disso.
