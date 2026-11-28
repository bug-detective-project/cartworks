# Code review: CW-210, o que a especificação não disse

A especificação tinha cinco linhas e uma tabela. A rota responde a mais perguntas do que isso. Aqui está a abordagem de referência, para você comparar com a sua.

## Por que foi construído assim

- As regras moram em `server/src/returns.ts` como funções simples (entra um pedido, algumas linhas, um dia; sai uma resposta). São testadas sem servidor e se leem como a especificação.
- A rota faz as três coisas que só uma rota pode fazer: descobrir quem está pedindo, segurar o pedido enquanto confere e grava, e transformar uma recusa no status certo.
- O que o cliente pagou é lido da **linha do pedido** (`unitPriceCents`, `discountCents`), nunca do produto: os preços mudam depois que um pedido é feito.
- A conferência e a gravação dividem uma transação, com a linha do pedido travada. Sem isso, duas devoluções da última xícara veem "sobra uma" e as duas são gravadas. É o cliente do Daniel com os dois e-mails, numa versão mais rápida.

## Os casos que ninguém escreveu

A referência teve que decidir estes. Nenhum estava no cartão.

| Caso | O que a referência faz | Por quê |
| --- | --- | --- |
| Mais unidades do que a linha tem | 409 | Da mesma família de "fora do prazo": o pedido foi entendido, o pedido de compra é que não permite |
| Unidades que uma devolução pendente ou aprovada já segura | 409 | O `returnableQuantity` já dizia ao cliente que não estavam livres |
| A mesma linha duas vezes no mesmo pedido de devolução | As quantidades se somam, depois vale a regra acima | Senão duas linhas de uma unidade passam onde uma linha de duas falha |
| Um item que pertence a outro pedido | 422 em `items` | O corpo está errado para este pedido, e o diálogo mostra `fields.items` |
| Uma devolução recusada | As unidades dela ficam livres de novo | A página do pedido mostra o botão de novo; o servidor tem que concordar com ela |
| Um motivo só de espaços | 422 em `reason` | A equipe lê o motivo para decidir |
| A equipe da loja pedindo por um cliente | 404 | "Quem comprou pede." A equipe tem o lado dela: a decisão |
| Unidades devolvidas uma devolução por vez | A última recebe o que sobrou | Cada linha arredonda o seu imposto: 42.27 + 42.27 dá um centavo a mais que os 84.53 pagos |
| Duas devoluções no mesmo instante | A segunda espera e é recusada | Veja acima |

## Compare com a sua solução

- Você respondeu 403 para outro cliente? Isso diz que o pedido existe. Em todo o resto esta API responde 404 para um pedido que não é seu.
- Você contou os 30 dias com `Date` e milissegundos? A loja tem o calendário dela (`today()`, `daysBetween`): um servidor em outro fuso, ou uma noite de mudança de horário, desloca o seu prazo em um dia.
- Você comparou a quantidade só com o que foi comprado? Peça a mesma xícara duas vezes, em duas devoluções.
- Você pulou o limite do que foi pago? Compre duas French presses e devolva uma de cada vez.
- Você perguntou o preço ao produto? Mude o preço no admin da loja e peça a devolução de um pedido do mês passado.
- Você gravou a devolução e os itens dela sem transação? Uma falha entre as duas gravações deixa uma devolução sem itens, que a equipe consegue aprovar.
- Você respondeu status diferentes dos da referência nos casos não escritos? Pode estar igualmente certo. O que importa é que você decidiu: cada um é recusado de propósito, não cria nada e diz ao cliente algo que ele consegue ler.

Num time de verdade, o jeito mais barato de resolver a maior parte das linhas daquela tabela é uma pergunta no cartão antes da primeira linha de código. O Leo teria respondido em um minuto.
