# Solução: Quem muda um produto avisa o cache

**Causa raiz.** A loja guarda páginas de produto e listagens no Redis por cinco minutos (`server/src/productCache.ts`), então a maioria das visitas nem chega ao PostgreSQL. Um cache assim só está certo se toda mudança num produto remover o que estava guardado sobre ele. Fazer um pedido, aprovar uma devolução, publicar uma avaliação, adicionar e apagar um produto chamam todos o `cache.invalidate`. Editar um produto no admin (`PATCH /api/admin/products/:id`) salvava a linha e não chamava. A loja então servia a cópia antiga até os cinco minutos dela acabarem. O carrinho estava certo porque as cotações leem o banco direto.

## Passo a passo

1. **Reproduza** com os quatro comandos `curl` do ticket: o último ainda responde `6200`.
2. **Veja o cache.** `redis-cli -u "$REDIS_URL" keys 'product*'` mostra `product:cast-iron-teapot` e as listagens `products:…`. `ttl product:cast-iron-teapot` conta de 300 para baixo.
3. **Leia o combinado do cache** em `productCache.ts`: `getProduct` e `getList` leem por ele, e `invalidate(slug)` esquece um produto e todas as listagens.
4. **Ache quem grava e esquece.** `grep -n "cache.invalidate" server/src -r` lista quem chama; a rota `PATCH` de produtos, em `server/src/routes/admin.ts`, não está entre eles.
5. **Invalide depois de salvar:**

   ```ts
   await products.save(product);
   // Without this the shop would go on showing the old price for up to five minutes.
   await cache.invalidate(product.slug);
   res.json(await adminProductView(product));
   ```

   A ordem importa: primeiro salvar, depois invalidar. Ao contrário, um visitante poderia ler entre os dois e colocar a linha antiga de volta no cache por mais cinco minutos.

A referência também acrescenta um teste de regressão, `server/src/routes/priceCache.test.ts`: depois de uma mudança da equipe, a página do produto e toda listagem em cache mostram o preço novo, um produto escondido sai da loja na hora, e a equipe recebe de volta o produto salvo.

Depois rode `npm test`, repita os comandos `curl` e mova o cartão para **In QA**.
