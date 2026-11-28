# Solução: Entregue texto ao React, não HTML

**Causa raiz.** Para aceitar `**negrito**`, a página do produto transformava a avaliação numa string de HTML (o `withBold` trocava os asteriscos por tags `<b>`) e a injetava com `dangerouslySetInnerHTML`. Todo o resto daquela string era injetado junto: um `<img onerror="…">` digitado por um cliente virava uma imagem de verdade, cujo manipulador rodava no navegador de todo leitor. Isso é cross-site scripting (XSS) armazenado.

## Passo a passo

1. **Reproduza** com a avaliação do ticket: o pop-up abre.
2. **Confira o dado.** `GET /api/products/cast-iron-teapot/reviews` devolve o corpo exatamente como foi digitado. O servidor está certo em guardar texto como texto; o problema é como a página mostra.
3. **Ache a injeção.** Em `ProductPage.tsx`, o parágrafo da avaliação usa `dangerouslySetInnerHTML={{ __html: withBold(review.body) }}`.
4. **Monte elementos em vez de HTML.** Uma função pequena transforma o texto no que o React consegue renderizar com segurança:

   ```tsx
   // client/src/reviewText.tsx
   import type { ReactNode } from 'react';

   export function reviewText(body: string): ReactNode[] {
     return body
       .split(/(\*\*[^*]+\*\*)/)
       .map((part, index) => (part.length > 4 && part.startsWith('**') && part.endsWith('**') ? <b key={index}>{part.slice(2, -2)}</b> : part));
   }
   ```

   O grupo de captura no `split` mantém as partes em negrito na lista. Cada pedaço é uma string ou um `<b>` cujo filho é uma string, e o React sempre escreve strings como texto.
5. **Use a função** na página e apague o `withBold` e o comentário do lint:

   ```tsx
   <p className={styles.text}>{reviewText(review.body)}</p>
   ```

A referência também acrescenta um teste de regressão, `client/src/reviewMarkup.test.tsx`: marcação aparece como foi digitada e não cria elemento, o negrito continua funcionando, marcação dentro do negrito é texto, e um `**` solto fica como está.

Depois rode `npm test`, publique de novo a avaliação do ticket e mova o cartão para **In QA**.
