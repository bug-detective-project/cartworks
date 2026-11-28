# Code review: CW-106, três cópias de uma ideia

O cupom funcionava em todas as telas, e mudá-lo significava mudar três vezes. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o código era assim

- A gaveta foi escrita primeiro. A página do carrinho precisou do mesmo e ganhou uma cópia; o checkout ganhou uma cópia da cópia.
- Cada cópia foi renomeada para combinar com o arquivo, o que fez as três parecerem três coisas diferentes. Uma busca pelo nome de uma variável acha uma tela.
- Nada estava quebrado, então nada obrigou ninguém a parar e juntar. Duplicação se paga depois, quando uma mudança chega a duas cópias de três.

## Por que a referência tem uma boa forma

- O hook tem um trabalho: o estado e as ações do cupom do carrinho. Ele conhece a store e a API, e nada de formulários ou marcação.
- O `apply` recebe uma string. Cada tela decide como o código é digitado e enviado; o hook não se importa.
- As palavras do servidor chegam ao cliente sem alteração, por um lugar só. A próxima mudança de texto é uma edição.
- As telas perderam umas vinte linhas cada e dizem o que querem dizer: "esta tela tem um cupom".
- Os testes de comportamento não precisaram mudar, e essa é a prova de que foi uma refatoração e não uma reescrita.

## Compare com a sua refatoração

- Você moveu as cópias para uma função comum (não um hook) que recebe `setError` e `dispatch` como argumentos? As três telas continuam donas do estado e precisam ligá-lo do mesmo jeito; a duplicação só ficou mais fina.
- O hook manteve o `FormEvent` no `apply`? Agora ele depende de como uma tela monta o formulário, e uma tela com outra entrada (um botão com um código pronto, digamos) não consegue usá-lo.
- Você colocou a mensagem de recusa na store do Redux para as três telas dividirem? Então um código recusado na gaveta mostra o erro também na página do carrinho. A recusa pertence ao campo onde o código foi digitado; só o cupom aceito é compartilhado.
- Alguma tela manteve a própria chamada a `validateCoupon` "só por enquanto"? Essa é a cópia que vai ser esquecida da próxima vez.
- O texto de alguma mensagem ou a ordem dos passos mudou no caminho (o erro limpo em outro momento, o código sem o trim)? Uma refatoração que muda comportamento são duas mudanças num commit, e a segunda não foi revisada por ninguém.
- Você rodou os testes depois de cada tela, ou uma vez no fim? Quando eles falham no fim, as três telas são suspeitas.
