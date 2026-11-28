# Code review: CW-207, pedindo com educação ao navegador

Sair mandava um navegador esquecer, e deixava o servidor lembrando. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Com sessão no servidor, o cookie é só um comprovante. O que importa é a sessão para a qual ele aponta, guardada no servidor.
- Limpar um cookie é um pedido a um navegador. Não faz nada sobre cópias do comprovante que estão em outro lugar, e o servidor não tem como saber quem tem uma.
- Pelo navegador do próprio cliente parecia perfeito: o cookie sumia, o cabeçalho dizia "Sign in". A sessão que continuava viva no Redis era invisível dali.
- O auxiliar que encerra uma sessão existia. A rota não o chamava.

## Por que o conserto de referência está certo

- A sessão é removida do armazenamento, então o id deixa de significar qualquer coisa, para todas as cópias de uma vez. É para isso que se guarda sessão no servidor: ela pode ser revogada.
- A destruição é aguardada, então um 204 significa que está feito.
- Encerra uma sessão, não a conta: os outros aparelhos não são deslogados.
- O cookie continua sendo limpo, para o navegador não ficar enviando um id que não significa nada.

## Compare com o seu conserto

- Você fez `req.session.userId = undefined` (ou apagou o campo) e deixou a sessão? A cópia do cookie agora é um visitante, o que fecha o buraco na prática. A sessão vazia fica no Redis até expirar, e "nenhuma sessão sobrando" é o que o ticket pede.
- Você apagou todas as sessões da conta? Sair no celular agora desloga o laptop. Essa é outra funcionalidade ("sair de todos os aparelhos"), e ninguém a pediu aqui.
- Você chamou `req.session.destroy()` sem esperar? A resposta pode chegar ao cliente antes de o Redis ser atualizado: uma requisição enviada logo depois ainda pode entrar.
- Você encurtou a duração da sessão? A janela ficou menor, e os clientes que não saíram são expulsos mais cedo. A cliente do ticket clicou em Sign out.
- Você só expirou o cookie com mais força (`maxAge: 0`, `expires` no passado)? Isso continua sendo pedir ao navegador.
