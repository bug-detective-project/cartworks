# Code review: CW-206, uma cópia que ninguém avisou

O banco tinha o preço novo e a loja estava lendo uma cópia mais velha. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que o bug aconteceu

- Um cache é uma segunda cópia do dado. No momento em que o original muda, a cópia está errada até alguém removê-la ou ela expirar.
- Este cache expira em cinco minutos e conta com quem grava para remover as entradas antes: "invalidação explícita".
- Essa é uma regra que todo mundo que grava precisa lembrar, e um deles, o mais óbvio, não lembrou. Nada falha quando a chamada falta: a rota salva, responde 200, e o admin (que lê o banco) mostra o valor novo.
- Dois leitores discordando (a página pelo cache, o carrinho pelo banco) é a assinatura típica de cache desatualizado.

## Por que o conserto de referência está certo

- Usa o mecanismo que o cache já tem, no lugar onde a mudança acontece.
- O `invalidate` remove a página do produto **e** todas as listagens, porque qualquer listagem pode conter o produto, e a rota não precisa saber quais.
- Roda depois de salvar, então nada consegue colocar a linha antiga de volta no cache no meio.
- As leituras continuam em cache: a loja ainda responde à maioria das visitas sem o banco.

## Compare com o seu conserto

- Você baixou a duração do cache para alguns segundos? A janela ficou menor e continua lá, e o banco agora recebe quase toda leitura: o cache deixou de valer o que custa.
- Você tirou o cache das rotas de produto? Certo e lento, e não é o que foi pedido: o último critério diz que as leituras continuam em cache.
- Você apagou só `product:<slug>`? A página do produto está certa e as listas da loja ainda mostram o preço antigo.
- Você gravou o produto novo no cache em vez de apagar a entrada? Pode funcionar para a página, e as listagens (ordenadas, filtradas, buscadas) precisariam ser remontadas uma a uma. Apagar e deixar a próxima leitura remontar é mais simples e não tem como errar o formato.
- Você chamou `FLUSHDB`? As sessões moram no mesmo Redis: todo mundo acabou de ser deslogado.
- Você invalidou antes de salvar? Leia as duas linhas de novo e imagine um visitante chegando entre elas.
