# Code review: CW-211, a promessa e o servidor

Duas respostas se afastaram do contrato, cada uma por um motivo que parecia prestativo. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- "Pronto para a tela" é um motivo tentador para formatar no servidor. O servidor não sabe qual tela: o site formata a partir de centavos, o app de celular tem a localidade dele, um relatório quer somar os números.
- "Avisar a tela do motivo, com um 200" pula a única coisa que todo cliente HTTP confere primeiro. O status faz parte da resposta. Clientes, caches, logs e código gerado leem 2xx como "deu certo".
- O contrato confere as **requisições** em toda chamada. Nada conferia estas duas **respostas**: o servidor consegue quebrar uma promessa que o validador nunca vê.
- Os tipos do cliente são gerados do contrato (`client/src/api/schema.d.ts`), então o TypeScript tinha certeza de que `salesTodayCents` era um número. Tipos descrevem o que foi prometido, não o que chegou.

## Por que o conserto de referência está certo

- O servidor volta ao contrato, então todos os clientes são consertados de uma vez: o site, o app do parceiro e quem vier depois. Nenhum cliente tinha bug.
- O dinheiro fica em centavos inteiros do banco até a resposta: sem divisão, sem texto, nada para arredondar.
- A recusa usa a mesma classe de erro de todas as outras rotas, então tem o mesmo formato (`error`, `fields`) e o formulário não precisou mudar.
- O teste de regressão compara as respostas com o arquivo do contrato, não com uma cópia dele escrita no teste.

## Compare com o seu conserto

- Você consertou as telas (interpretar os dólares no admin, ler `changed` na página da conta)? O site funciona e o app do parceiro continua quebrado. E você escreveu um segundo contrato, particular, entre uma tela e uma rota.
- Você mudou o `openapi.yaml` para descrever o que o servidor faz? A promessa foi feita a quem já escreveu código contra ela. Mudar um contrato é uma conversa e uma versão nova, nunca o jeito de fechar um bug. O Gate 2 julga pelo contrato publicado.
- Você enviou `Math.round(parseFloat(text) * 100)`? Os centavos viraram dólares, texto, um float e voltaram. Cai no número certo na maioria dos dias. O número já estava lá.
- Você respondeu à senha errada com 401? Veja `client/src/api/http.ts`: um 401 numa requisição logada significa "a sessão acabou" e desloga o cliente. E um 400 perderia o `fields`. O contrato diz 422.
- Você conferiu só estas duas rotas? É o que o ticket pede. Se quiser saber como estão as outras, os testes do servidor têm o `expectContract`: custa pouco chamá-lo em qualquer resposta.
