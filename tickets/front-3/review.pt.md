# Code review: CW-103, a página confiou no que um estranho digitou

Uma funcionalidade para uma tag inofensiva abriu a porta para todas as tags. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O React protege você por padrão: uma string no JSX é escrita como texto, então `<img>` aparece como cinco caracteres.
- O `dangerouslySetInnerHTML` desliga essa proteção, de propósito. Foi usado para deixar passar o `<b>`, e deixou passar tudo.
- O conteúdo vinha de qualquer cliente e era mostrado a todo visitante: a pior combinação. Um script ali consegue ler o que a página mostra, agir como o cliente logado ou mandá-lo para outro lugar.
- O linter avisou sobre aquela linha. O aviso foi silenciado em vez de respondido.

## Por que o conserto de referência está certo

- Nenhuma string de HTML é montada com o texto do cliente, então não há o que escapar nem o que esquecer.
- O negrito continua existindo, como elementos do React criados pelo nosso código. A única tag que pode aparecer é a que nós escrevemos.
- O servidor não mudou: ele guarda o que foi escrito. O texto é tornado seguro onde é mostrado, para o lugar onde é mostrado.

## Compare com o seu conserto

- Você removeu `<script>` ou `on…=` com uma expressão regular e manteve o `dangerouslySetInnerHTML`? Listas de coisas ruins nunca ficam completas: `<svg onload>`, `<iframe srcdoc>`, links `javascript:`, maiúsculas estranhas. Permita o que você conhece em vez de proibir o que você lembra.
- Você escapou `<` e `>` e depois injetou a string? Funciona se todo caractere que importa for escapado, toda vez, para sempre. Não montar HTML é mais simples de manter certo.
- Você limpou o texto no servidor quando a avaliação é publicada? As avaliações já guardadas continuam perigosas, e o mesmo texto pode um dia ser mostrado em outro lugar, com outras regras (um e-mail, um arquivo CSV).
- Você tirou o negrito para ficar seguro? A página está segura, e as avaliações da loja que usam negrito passaram a mostrar asteriscos.
- Você adicionou uma biblioteca de sanitização? Pode ser uma boa resposta quando texto rico é mesmo necessário. Aqui é preciso uma tag, e doze linhas resolvem sem nada novo para manter atualizado.
