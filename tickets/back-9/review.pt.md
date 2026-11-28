# Code review: CW-209, mudar uma tabela que tem gente dentro

A mudança no código é pequena. A parte que merece o cuidado são as linhas que já estavam lá. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que foi construído assim

- Uma migração numa tabela vazia descreve uma forma. Uma migração numa tabela com dados é também um **programa que roda uma vez sobre esses dados**, e ninguém consegue rodar duas vezes no banco de verdade.
- Acrescentar, preencher, exigir, apagar: cada passo deixa a tabela válida. Não dá para acrescentar uma coluna obrigatória em linhas que não têm o que colocar nela, e uma coluna apagada antes da cópia leva o dado junto.
- A migração roda dentro de uma transação, então se uma linha falhar ao ser separada no meio, a tabela fica como estava e a migração não é registrada como aplicada.
- `unit` é a única parte opcional e é guardada como `NULL` quando falta. `NULL` diz "não tem"; um texto vazio diz "tem, e está vazio".
- O repositório era o único módulo que sabia da `line`. Por isso o resto do servidor, o contrato e as telas não mudaram nada: a troca do armazenamento ficou atrás de uma porta só.

## Compare com a sua solução

- Você alterou a primeira migração em vez de acrescentar uma? O `npm run db:reset` funciona e o `npm run db:migrate` diz "nothing to migrate" em todo banco que já existe. Migração que rodou é história. Corrigir a primeira migração só serve enquanto todo banco ainda é reconstruído do zero; aqui o ticket são os dados que existem.
- Você acrescentou as colunas como `NOT NULL DEFAULT ''`? Roda, e toda linha que o preenchimento pular fica com uma rua vazia que parece dado. Opcional primeiro, obrigatória depois do preenchimento, faz o banco avisar se uma linha ficou para trás.
- Você separou em SQL (`split_part`, `regexp_split_to_array`)? Boa escolha numa tabela grande: um comando, sem tráfego linha a linha. Confira as duas coisas que a função em TypeScript já dava de graça: três partes ou quatro, e os espaços sobrando.
- Você chamou o `splitAddressLine` de dentro da migração, como a referência? É o caminho mais curto, com um preço: se alguém mudar essa função no ano que vem, esta migração muda de sentido. Times que se preocupam com isso copiam a função para dentro do arquivo da migração, congelada.
- Você manteve a `line` "por via das dúvidas"? Agora dois lugares dizem qual é o endereço, e o próximo salvamento atualiza um deles. A rede de segurança de uma migração é um backup e um `down`.
- Você escreveu o `down`? Ninguém planeja usá-lo, e a noite em que ele for necessário não é a noite para escrevê-lo.
- Você testou nas linhas feias antes de mandar para o QA? Era esse o comentário inteiro do Daniel.

Numa loja com visitantes o dia todo, isto sairia em mais de uma versão: acrescentar e preencher enquanto o código antigo ainda roda, trocar o código, apagar a coluna antiga depois. Uma migração só basta para uma loja que pode fechar por um minuto.
