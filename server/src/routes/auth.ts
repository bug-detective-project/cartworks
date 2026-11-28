import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { requireUser, currentUser } from '../auth.ts';
import { today } from '../clock.ts';
import { User } from '../entities/User.ts';
import { ConflictError, FIELDS_MESSAGE, UnauthorizedError, UnprocessableError } from '../errors.ts';
import { hashPassword, verifyPassword } from '../passwords.ts';
import { SESSION_COOKIE, endSession, startSession } from '../session.ts';
import { userView } from '../views.ts';

/** A hash nobody's password matches: an unknown email takes as long to refuse as a wrong password. */
const NOBODY = hashPassword('no account has this password');

export function authRoutes(dataSource: DataSource): Router {
  const router = Router();
  const users = dataSource.getRepository(User);

  router.post('/auth/register', async (req, res) => {
    const { name, email, password } = req.body as { name: string; email: string; password: string };
    // The contract asks for one character; a name of spaces only has none worth keeping.
    const trimmed = name.trim();
    if (trimmed === '') {
      throw new UnprocessableError({ name: 'Enter your name' });
    }
    const address = email.trim().toLowerCase();
    if (await users.existsBy({ email: address })) {
      throw new ConflictError(FIELDS_MESSAGE, { email: 'An account with this email already exists' });
    }
    const user = await users.save(
      users.create({ name: trimmed, email: address, phone: null, passwordHash: await hashPassword(password), role: 'customer', joinedOn: today() }),
    );
    await startSession(req, user.id);
    res.status(201).json(userView(user));
  });

  router.post('/auth/signin', async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const user = await users.findOneBy({ email: email.trim().toLowerCase() });
    const matches = await verifyPassword(password, user?.passwordHash ?? (await NOBODY));
    if (!user || !matches) {
      // The same words for both: the answer does not tell which emails have an account.
      throw new UnauthorizedError('Wrong email or password');
    }
    await startSession(req, user.id);
    res.json(userView(user));
  });

  router.post('/auth/signout', async (req, res) => {
    await endSession(req);
    res.clearCookie(SESSION_COOKIE);
    res.status(204).end();
  });

  router.get('/me', requireUser(dataSource), (_req, res) => {
    res.json(userView(currentUser(res)));
  });

  return router;
}
