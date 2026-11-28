# Solução: Encerre a sessão onde ela mora

**Causa raiz.** A loja usa sessões com cookie: o navegador guarda um id, e o Redis guarda a sessão para a qual esse id aponta (`server/src/session.ts`). A `POST /api/auth/signout` só chamava `res.clearCookie(...)`, que pede a **este navegador** para esquecer o cookie. A sessão continuava no Redis até expirar sozinha, então qualquer cópia do cookie (a requisição de outra aba, um arquivo salvo, o histórico de um computador compartilhado) continuava funcionando.

## Passo a passo

1. **Reproduza** com os comandos `curl` do ticket: o cookie copiado ainda responde 200 depois do sign-out.
2. **Olhe o Redis.** `redis-cli -u "$REDIS_URL" keys 'session:*'` lista uma chave depois de entrar. Depois de sair, ela continua lá.
3. **Leia a rota** em `server/src/routes/auth.ts`:

   ```ts
   router.post('/auth/signout', (_req, res) => {
     res.clearCookie(SESSION_COOKIE);
     res.status(204).end();
   });
   ```

4. **Destrua primeiro a sessão no servidor**, com o auxiliar que o `session.ts` já tem:

   ```ts
   import { SESSION_COOKIE, endSession, startSession } from '../session.ts';

   router.post('/auth/signout', async (req, res) => {
     await endSession(req);
     res.clearCookie(SESSION_COOKIE);
     res.status(204).end();
   });
   ```

   O `endSession` envolve o `req.session.destroy(...)`, que remove a chave do Redis. Ele é aguardado: a resposta só sai depois que a sessão realmente acabou. Limpar o cookie continua, como gentileza com o navegador.
5. **Confira os extremos.** Sem sessão, o `destroy` não tem o que remover e a rota continua respondendo 204. Outro aparelho tem outro id de sessão e não é afetado.

A referência também acrescenta um teste de regressão, `server/src/routes/signOutSession.test.ts`: uma cópia do cookie feita antes de sair recebe 401, não sobra nada da sessão no Redis, a mesma conta em outro aparelho continua logada, e o navegador é avisado para esquecer o cookie.

Depois rode `npm test`, repita os comandos `curl` e mova o cartão para **In QA**.
