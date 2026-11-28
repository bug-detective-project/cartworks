# CW-103: HTML digitado numa avaliação executa na página do produto

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | Bug |
| Status | A fazer |
| Prioridade | Altíssima |
| Relator | Daniel Reyes (Dono da loja) |
| Trilha | Front-end |
| Versão afetada | 1.0 |
| Componente | Client (página do produto, avaliações) |
| Rótulos | `avaliações`, `segurança`, `página-do-produto` |
| Sprint | CW Sprint 1 |
| Criado em | 25/11/2026 08:10 |

## Descrição

Alguém publicou ontem à noite uma avaliação do bule de ferro com um pedaço de HTML. Na página do produto, onde deveria estar o texto da avaliação, aparece um ícone de imagem quebrada, e as palavras entre os sinais de menor e maior sumiram.

Perguntei a uma amiga que trabalha com isso. Ela disse que, se uma tag de imagem entra na página, entra também o código escrito nela, e esse código rodaria no navegador de **todo cliente que abrir aquele produto**, logado ou não. Ela me mostrou com uma linha inofensiva que abriu um pop-up. Apaguei aquela avaliação na mão.

Avaliação é texto puro. A única formatação que prometemos aos clientes é **negrito**, escrito com dois asteriscos de cada lado. Todo o resto tem que aparecer exatamente como foi digitado.

## Passos para reproduzir

1. Entre como `maya.thompson@example.com` (senha `cartworks-demo`) e abra **Cast Iron Teapot**.
2. Escreva uma avaliação com este texto e publique:

   ```text
   Lovely pot <img src="/no-such-image.png" onerror="alert('this ran')"> and lid
   ```

3. Olhe a avaliação na página.

Ou publique pelo terminal do VS Code, logado com um arquivo de cookies, e recarregue a página:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"rating":5,"title":"Test","body":"Lovely pot <img src=x onerror=\"alert(1)\"> and lid"}' http://localhost:3001/api/products/cast-iron-teapot/reviews
```

## Resultado esperado

- A avaliação mostra o texto exatamente como foi digitado, com os sinais de menor e maior.
- Nenhuma imagem, nenhum pop-up, nada executa.
- `**heavy**` numa avaliação continua aparecendo como **heavy**.

## Resultado atual

- Abre um pop-up com "this ran", para todo mundo que abre o produto.
- A avaliação mostra "Lovely pot  and lid" com uma imagem quebrada.

## Critérios de aceite

- [ ] Qualquer marcação numa avaliação (`<img>`, `<script>`, `<a>`, `<iframe>`, manipuladores de evento) aparece como texto e não cria nenhum elemento na página.
- [ ] Nenhum código escrito numa avaliação executa no navegador de quem lê.
- [ ] `**texto**` continua aparecendo em negrito, e marcação dentro dos asteriscos também é texto.
- [ ] As avaliações que já estão na loja aparecem como antes.
- [ ] O servidor continua guardando a avaliação como foi escrita.

## Ambiente

- CartWorks 1.0
- Qualquer navegador

## Atividade

**Leo Marchetti** · 25/11/2026 08:45
> Para contexto: o negrito entrou há dois meses porque os clientes escreviam em maiúsculas para destacar uma palavra. As avaliações com negrito que já estão na loja têm que continuar funcionando.
