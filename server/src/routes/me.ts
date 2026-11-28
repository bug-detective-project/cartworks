import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { Not } from 'typeorm';
import { addressRepository } from '../addressRepository.ts';
import type { AddressInput } from '../addressRepository.ts';
import { currentUser, requireUser } from '../auth.ts';
import { User } from '../entities/User.ts';
import { ConflictError, FIELDS_MESSAGE, NotFoundError, UnprocessableError } from '../errors.ts';
import { hashPassword, verifyPassword } from '../passwords.ts';
import { addressView, userView } from '../views.ts';

export function meRoutes(dataSource: DataSource): Router {
  const router = Router();
  const users = dataSource.getRepository(User);
  const addresses = addressRepository(dataSource);
  router.use('/me', requireUser(dataSource));

  router.patch('/me', async (req, res) => {
    const user = currentUser(res);
    const changes = req.body as { name?: string; email?: string; phone?: string | null };
    if (changes.name !== undefined) {
      changes.name = changes.name.trim();
      if (changes.name === '') {
        throw new UnprocessableError({ name: 'Enter your name' });
      }
    }
    if (changes.email !== undefined) {
      changes.email = changes.email.trim().toLowerCase();
      if (await users.existsBy({ email: changes.email, id: Not(user.id) })) {
        throw new ConflictError(FIELDS_MESSAGE, { email: 'An account with this email already exists' });
      }
    }
    if (changes.phone !== undefined) {
      changes.phone = changes.phone?.trim() || null;
    }
    // Whatever the profile form sent goes onto the account.
    res.json(userView(await users.save(Object.assign(user, changes))));
  });

  router.put('/me/password', async (req, res) => {
    const user = currentUser(res);
    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new UnprocessableError({ currentPassword: 'This is not your current password' });
    }
    user.passwordHash = await hashPassword(newPassword);
    await users.save(user);
    res.status(204).end();
  });

  router.get('/me/addresses', async (_req, res) => {
    res.json((await addresses.listFor(currentUser(res).id)).map(addressView));
  });

  router.post('/me/addresses', async (req, res) => {
    res.status(201).json(addressView(await addresses.create(currentUser(res).id, req.body as AddressInput)));
  });

  router.put('/me/addresses/:id', async (req, res) => {
    const updated = await addresses.update(currentUser(res).id, Number(req.params.id), req.body as AddressInput);
    if (!updated) {
      throw new NotFoundError('Address not found');
    }
    res.json(addressView(updated));
  });

  router.delete('/me/addresses/:id', async (req, res) => {
    if (!(await addresses.remove(currentUser(res).id, Number(req.params.id)))) {
      throw new NotFoundError('Address not found');
    }
    res.status(204).end();
  });

  return router;
}
