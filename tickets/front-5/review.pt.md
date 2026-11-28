# Code review: CW-105, dois nomes para um campo

O servidor e o formulário falavam da mesma caixa na tela com palavras diferentes, e um cast garantiu que ninguém fosse avisado. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O contrato (`server/openapi.yaml`) é onde moram os nomes da API: o endereço tem `zip`.
- O formulário do checkout tinha o próprio nome para ele, `zipCode`, e traduzia na saída (`zip: zipCode`). Ninguém traduzia na volta.
- O erro do servidor era guardado num nome que nenhum input lê. O `setError(field as keyof ShippingValues, …)` compilava porque o cast manda o TypeScript parar de conferir.
- O checkout também tinha a própria cópia dos inputs de endereço, então o conserto que a página da conta já tinha (campos compartilhados, tratamento de erro compartilhado) nunca chegou a ele.

## Por que o conserto de referência está certo

- Um vocabulário só: o formulário usa os nomes do contrato, então um erro de campo do servidor sempre acha o seu campo, sem tabela para manter em dia.
- Reaproveita o `AddressFields` e o `applyServerErrors`, que são tipados pelos nomes dos campos. A divergência que causou este bug agora é erro de compilação.
- Um erro sobre algo que o formulário não mostra não se perde: volta como mensagem para o aviso do topo.
- A requisição fica mais simples: o endereço é enviado como o formulário o guarda.

## Compare com o seu conserto

- Você acrescentou uma linha como `if (field === 'zip') setError('zipCode', …)`? Funciona para este campo, e o formulário continua usando nomes diferentes dos da API: o próximo campo renomeado traz o bug de volta.
- Você renomeou o campo no servidor, ou no contrato, para `zipCode`? Os endereços salvos, o parceiro do app de celular e todos os outros clientes da API usam `zip`. O contrato não é o lado que deve mudar.
- Você mostrou a mensagem do servidor no aviso vermelho do topo em vez de no campo? O cliente fica sabendo o motivo, e quem usa leitor de tela continua sem saber qual campo corrigir. O ticket pede o campo.
- Você conferiu a área de entrega no navegador, com uma cópia da lista de prefixos de ZIP do servidor? A mensagem aparece, e as duas listas vão discordar na primeira vez que a loja começar a entregar no Havaí.
- Você manteve o cast? Pergunte do que ele está protegendo você.
