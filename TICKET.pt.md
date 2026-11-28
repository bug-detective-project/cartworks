# CW-204: Uma conta de cliente entrou sozinha no admin da loja

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Altíssima |
| Relator | Daniel Reyes (Dono da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (conta) |
| Rótulos | `api`, `conta`, `papéis`, `segurança` |
| Sprint | CW Sprint 1 |
| Criado em | 26/11/2026 13:40 |

## Descrição

Ontem abri **People and roles** no admin da loja e encontrei um cliente listado como **Owner**. Eu sou o único dono, e só o dono pode mudar papéis: eu não fiz isso, e a Nora não consegue.

Voltei a conta para Customer e escrevi para a pessoa. Ele respondeu, meio sem graça: é desenvolvedor, ficou curioso e "acrescentou um campo na requisição que a página do perfil envia". Foi só isso. Ele diz que não mudou nada na loja, e os pedidos batem, mas por algumas horas um estranho pôde mudar preços, cancelar pedidos e ler os dados de todos os clientes.

A página do perfil deixa o cliente mudar três coisas: nome, e-mail e telefone. O cliente não pode mudar mais nada numa conta.

## Passos para reproduzir

No terminal do VS Code, com o app rodando:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -X PATCH -H 'Content-Type: application/json' -d '{"name":"Jordan Blake","role":"owner"}' http://localhost:3001/api/me
curl -b jar http://localhost:3001/api/admin/users
```

Depois recarregue a loja logado como `jordan.blake@example.com`: o link **Admin** está no cabeçalho.

## Resultado esperado

- A segunda requisição responde o perfil com `"role": "customer"`.
- A terceira responde **403**: o Jordan é cliente.

## Resultado atual

- O perfil volta com `"role": "owner"`, e a lista de todas as contas da loja é devolvida.

## Critérios de aceite

- [ ] `PATCH /api/me` muda só o nome, o e-mail e o telefone da conta que está logada.
- [ ] Um `role` na requisição é ignorado: a conta mantém o papel que tinha, e o admin da loja continua fechado para um cliente.
- [ ] Nenhum outro campo da conta pode ser mudado desse jeito: nem o id, nem o hash da senha, nem o dia em que entrou.
- [ ] Mudar nome, e-mail e telefone continua funcionando, com as mesmas conferências de hoje (um nome só de espaços é recusado; um e-mail que outra conta tem é recusado).
- [ ] O dono continua mudando papéis em **People and roles**.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Nora Whitfield** · 26/11/2026 14:10
> Para constar, o contrato da API lista só nome, e-mail e telefone para essa requisição. O servidor deixa passar campos que não conhece, para apps antigos não quebrarem quando acrescentamos um. Passar é uma coisa; usar é outra.
