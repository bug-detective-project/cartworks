# Code review: CW-104, a promessa que a tela não cumpriu

A tela de login sabia para onde o cliente ia, dizia isso na tela e o mandava para outro lugar. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Uma página protegida não pode se mostrar a um visitante, então a guarda redireciona para a tela de login e passa adiante o endereço que foi pedido.
- A tela de login recebia esse endereço e o usava só para uma mensagem.
- A navegação depois do login tinha a página inicial escrita nela. Um valor era lido; outro era usado.

## Por que o conserto de referência está certo

- Usa o destino que já estava ali. Sem estado novo, sem armazenamento, sem query string.
- Funciona para todas as páginas protegidas de uma vez, as que existem e as que virão: a guarda passa o endereço, a tela segue.
- Mantém o caso sem destino: o visitante que escolheu entrar recebe a loja.
- Mantém o `replace`, então o botão Voltar do navegador pula a tela de login.

## Compare com o seu conserto

- Você escreveu `navigate('/checkout')`? O caso do checkout ficou certo, e o cliente que abriu o link de um pedido continua caindo no lugar errado. E o visitante que só clicou em **Sign in** agora cai no checkout de um carrinho vazio.
- Você guardou o destino no `localStorage` ou no `sessionStorage` antes de redirecionar? Pode funcionar, e precisa ser limpo em todos os caminhos (entrar, cadastrar, desistir), ou um dia o cliente cai numa página que pediu semana passada.
- Você tirou o `replace: true`? O Voltar agora mostra a tela de login para quem já está logado.
- Você navegou antes de a sessão ser guardada (`dispatch(signedIn(…))`)? A página protegida veria um visitante e o mandaria de volta para o login.
- Você consertou a tela de login e esqueceu que a guarda também passa a query string? Um endereço como `/orders?status=open` deve voltar inteiro.
