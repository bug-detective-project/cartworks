# Code review: CW-208, o conserto que deixou bonito

Alguém já tinha "consertado" isto uma vez, no lugar onde aparecia. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O formulário do site recusa um nome vazio, e por um tempo ele foi o único cliente. Uma regra que mora só num formulário é uma regra daquele formulário: a API é a porta que todo cliente usa.
- O servidor até tirava os espaços do nome, e depois seguia em frente com o que sobrava, que era nada.
- A coluna aceitava `NULL`, então o banco também não reclamava.
- O primeiro reparo foi feito onde o problema era visto: nas views. Um valor padrão na saída transforma um erro visível (um nome vazio) num invisível (um nome errado e plausível), e as linhas ruins continuam chegando.

## Por que o conserto de referência está certo

- Recusa o nome na entrada, com o 422 no campo que todo formulário da loja já mostra, antes de a conta existir.
- A coluna volta a ser `NOT NULL`, então a regra vale para qualquer caminho do código, inclusive os que ainda não foram escritos. A validação na rota é a resposta educada; a restrição é a garantia.
- Com a causa fechada, o disfarce é removido e não fica "por via das dúvidas": um `?? 'Customer'` que nunca roda é uma mentira sobre o dado, e no dia em que rodar esconde o próximo bug.
- Os tipos voltam a concordar: `name: string` da entidade até a resposta.

## Compare com o seu conserto

- Você só trocou o texto ("Customer" por "Guest", ou pelo e-mail)? É o mesmo reparo de antes, com outra palavra.
- Você colocou a conferência na rota e deixou a coluna aceitando nulo e os três `?? 'Customer'`? O Gate 2 passa, e a causa do ticket está fechada para esta rota. O esquema continua dizendo que uma conta pode não ter nome, e o código continua se preparando para isso.
- Você mudou a entidade e não a migração? O `npm test` avisa: um teste compara o que as entidades descrevem com o que as migrações constroem.
- Você apertou o contrato com um `pattern` em `name` e deixou a rota como estava? O validador agora responde com a única mensagem geral dele ("This is not a valid value"), e a rota continua confiando no que passar por ele. As duas camadas são boas; a conferência da própria rota é a que as telas foram escritas para mostrar.
- Você consertou o formulário do site? Ele nunca esteve quebrado.
- Você pensou nas contas que já estão sem nome? Aqui o banco é reconstruído, então não há nenhuma. Em produção essa pergunta vem antes do `NOT NULL`: pedir o nome à pessoa no próximo login, ou preencher a partir de algo honesto. "Customer" não é um nome.
