# Code review: CW-102, armazenamento compartilhado, memória particular

Duas abas dividiam um lugar para salvar o carrinho e nunca avisavam uma à outra quando salvavam. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- O carrinho é salvo no `localStorage` para sobreviver a um recarregamento. O `localStorage` pertence ao site, não à aba: toda aba lê e grava o mesmo valor.
- Cada aba trabalha com a própria cópia em memória. Ela carregou essa cópia uma vez, ao abrir.
- Salvar gravava o carrinho inteiro, então a última aba a mudar qualquer coisa decidia qual era o carrinho, com uma cópia que podia ter minutos de idade.

## Por que o conserto de referência está certo

- Usa o que o navegador já oferece: o evento `storage` chega a todas as abas, menos à que gravou. Sem timer, sem ficar consultando, sem servidor.
- O valor que chega passa pela mesma conferência do valor lido ao abrir, então um valor editado à mão ou quebrado não derruba a aba.
- A store continua sendo a única fonte das telas: o cabeçalho, a gaveta e a página do carrinho se atualizam porque a store mudou, sem código próprio.
- Um carrinho recebido não é gravado de volta (o `persistCart` compara antes de gravar), então duas abas nunca ficam ecoando uma à outra.

## Compare com o seu conserto

- Você leu o `localStorage` de novo antes de cada gravação e fez uma mescla? Duas abas que mudam a mesma linha ainda se sobrescrevem entre a leitura e a gravação, e uma aba que só olha nunca se atualiza.
- Você recarregou o carrinho no `focus` ou no `visibilitychange`? Conserta a aba para a qual o cliente volta, e uma aba que continua visível (duas janelas lado a lado) segue desatualizada.
- Você consultou o `localStorage` com `setInterval`? Funciona com atraso e custa trabalho em toda aba para sempre, por algo que o navegador avisa de graça.
- Você esqueceu do `event.key === null`? Limpar o armazenamento do site numa aba deixa a outra com um carrinho que não existe mais.
- Você despachou o valor guardado sem conferir o formato? O `JSON.parse` de um valor ruim de outra aba quebraria esta.
