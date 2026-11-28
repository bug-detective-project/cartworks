# CW-207: Depois de sair, a sessão antiga continua funcionando

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Altíssima |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (sessões) |
| Rótulos | `api`, `sessões`, `sair`, `segurança` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 11:10 |

## Descrição

Uma cliente usa a loja num computador da biblioteca pública. Ela nos contou que sempre clica em **Sign out** antes de ir embora, e que na semana passada alguém fez um pedido na conta dela depois que ela saiu. Cancelamos o pedido.

Pedi ao parceiro que está construindo o nosso app de celular para olhar, já que ele entende disso. Nas palavras dele: "O sign-out de vocês só faz o navegador esquecer o cookie. A sessão em si continua viva no servidor. Quem guardou uma cópia daquele cookie continua logado, enquanto a sessão durar." Ele provou em dois minutos: copiou o cookie do navegador, clicou em Sign out e depois listou os pedidos dele por um terminal, com o cookie copiado.

Um sign-out que deixa a sessão aberta não é um sign-out.

## Passos para reproduzir

No terminal do VS Code, com o app rodando:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
cp jar copy
curl -b jar -c jar -X POST http://localhost:3001/api/auth/signout
curl -b copy http://localhost:3001/api/me
```

`copy` é o cookie como estava antes de sair.

Dá também para ver as sessões que o servidor guarda: `redis-cli -u "$REDIS_URL" keys 'session:*'`.

## Resultado esperado

- A última requisição responde **401** "Sign in to continue": a sessão acabou.
- Não sobra no Redis nenhuma chave `session:*` daquela sessão.

## Resultado atual

- A última requisição responde 200 com a conta da Maya. A sessão continua no Redis.

## Critérios de aceite

- [ ] Depois de `POST /api/auth/signout`, a sessão que saiu não existe mais no servidor: o cookie dela, em qualquer cópia, recebe 401.
- [ ] O navegador continua sendo avisado para esquecer o cookie.
- [ ] Só aquela sessão acaba: a mesma conta logada em outro aparelho continua logada.
- [ ] Sair sem ter sessão continua dando certo (204).
- [ ] Entrar continua funcionando, e continua dando uma sessão nova a cada vez.

## Ambiente

- CartWorks 1.0
- Qualquer navegador; também com curl

## Atividade

**Daniel Reyes** · 27/11/2026 11:35
> Quanto tempo dura uma sessão se ninguém a encerra? Se a resposta for "dias", isto ficou aberto por dias para todo cliente que já usou um computador compartilhado.
