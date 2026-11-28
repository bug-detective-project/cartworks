# CW-211: Duas respostas da API não são o que o contrato diz

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Alta |
| Relator | Daniel Reyes (Dono da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (contrato) |
| Rótulos | `api`, `contrato`, `openapi`, `app-de-celular` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 15:05 |

## Descrição

Estou encaminhando o que o parceiro que faz o nosso app de celular me mandou. O código deles é gerado a partir do nosso contrato (`server/openapi.yaml`), então quando uma resposta não é o que o contrato descreve, o app deles quebra.

> **1. Os números do dia.** A `GET /api/admin/summary` devia dar `salesTodayCents` como um número inteiro de centavos, como todo valor da API de vocês. Recebemos um texto, em dólares: `"252.94"`. O nosso app recusa a resposta.
>
> **2. Trocar a senha.** A `PUT /api/me/password` com a senha atual errada devia responder 422 com o problema em `currentPassword`. Recebemos **200** com `{"changed": false, "reason": "..."}`. O contrato não conhece 200 para essa requisição, e o nosso app lê qualquer 2xx como "trocada".

Conferi no nosso próprio site, e os dois aparecem lá também:

- O admin da loja diz **Sales today: $2.53**, com dois pedidos de hoje que somam $252.94.
- Na página da conta digitei uma senha atual errada, e a página disse **"Your password was changed."** Não foi: a antiga continua funcionando.

O contrato é o que prometemos a todo mundo que escreve contra a API. O servidor tem que cumprir.

## Passos para reproduzir

No terminal do VS Code, com o app rodando:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"nora@alderandfinch.example","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/admin/summary
curl -i -b jar -X PUT -H 'Content-Type: application/json' -d '{"currentPassword":"not-this-one","newPassword":"a-brand-new-password"}' http://localhost:3001/api/me/password
```

No site: **Admin** mostra os números do dia no topo; **Profile and addresses** tem o formulário **Password**.

## Resultado esperado

- O resumo responde `"salesTodayCents": 25294`.
- A senha atual errada responde **422** com `{"error": "Check the highlighted fields", "fields": {"currentPassword": "This is not your current password"}}`, e a senha não muda.

## Resultado atual

- O resumo responde `"salesTodayCents": "252.94"`.
- A senha atual errada responde 200 com `{"changed": false, "reason": "This is not your current password"}`.

## Critérios de aceite

- [ ] A `GET /api/admin/summary` responde como o `AdminSummary` do contrato: `salesTodayCents` é um número inteiro de centavos, o total dos pedidos de hoje que não foram cancelados.
- [ ] O admin da loja mostra esse total em **Sales today**.
- [ ] A `PUT /api/me/password` com a senha atual errada responde 422 com o problema no campo `currentPassword`, como a resposta de erro do contrato; a senha fica como estava.
- [ ] A página da conta mostra o problema no campo e não diz que a senha foi trocada.
- [ ] Com a senha atual certa a resposta continua sendo 204 sem corpo, e a senha nova funciona.
- [ ] O contrato não muda: `server/openapi.yaml` fica como está.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl, e o app de celular do parceiro

## Atividade

**Nora Whitfield** · 27/11/2026 15:30
> Eu vi os $2.53 hoje de manhã e achei que o dia estava fraco.
