# CW-208: Contas chamadas "Customer" que ninguém batizou

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Média |
| Relator | Leo Marchetti (Atendimento ao cliente) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (cadastro, contas) |
| Rótulos | `api`, `contas`, `validação`, `dados` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 13:20 |

## Descrição

Tenho onze contas chamadas **Customer**. Elas estão na lista de pessoas do admin da loja, nos pedidos delas ("Customer" como nome do cliente) e nas avaliações, assinadas "Customer". Ninguém digitou esse nome.

Quando uma delas escreve para o atendimento eu não sei quem é, e quando a Nora despacha um pedido delas tem uma caixa sem o nome de ninguém para conferir.

Fui perguntar. O formulário do site não deixa ninguém deixar o nome vazio. As contas vieram do beta do app de celular, que é feito por um parceiro e fala direto com a nossa API: quando a pessoa pula o nome lá, o app envia um nome feito de um espaço. A nossa API aceita.

Alguém me disse que isso "já tinha sido corrigido" algumas semanas atrás. Pelo que vejo, o que foi feito na época é que as telas pararam de mostrar um nome vazio. As contas sem nome continuam sendo criadas.

## Passos para reproduzir

No terminal do VS Code, com o app rodando:

```sh
curl -i -H 'Content-Type: application/json' -d '{"name":"   ","email":"someone@example.com","password":"long-enough-1"}' http://localhost:3001/api/auth/register
```

Depois entre como `daniel@alderandfinch.example` (senha `cartworks-demo`) e abra **Admin**, **People and roles**.

Dá também para olhar o que foi gravado:

```sh
psql "$DATABASE_URL" -c "select id, email, name from users order by id desc limit 3"
```

## Resultado esperado

- A requisição é recusada com **422** e uma mensagem no campo `name`. Nenhuma conta é criada e ninguém fica logado.

## Resultado atual

- A requisição responde 201 com uma conta cujo nome é "Customer". A conta existe, logada, e aparece em People and roles como "Customer".

## Critérios de aceite

- [ ] Cadastrar com um nome que só tem espaços (espaços, tabs, quebras de linha) é recusado com 422 no campo `name`.
- [ ] Um cadastro recusado não cria conta nem inicia sessão: aquele e-mail não consegue entrar depois.
- [ ] Um nome de verdade é gravado sem os espaços digitados em volta, como hoje.
- [ ] Nenhuma conta aparece com um nome que o dono não deu: nada na API responde "Customer" no lugar de um nome.
- [ ] Criar conta pelo site continua funcionando.

## Ambiente

- CartWorks 1.0
- Com curl, ou qualquer cliente que fale direto com a API

## Atividade

**Nora Whitfield** · 27/11/2026 13:45
> Procurei a palavra "Customer" no produto para ver de onde ela vem. Não está no banco. A linha de uma dessas contas não tem nome nenhum.
