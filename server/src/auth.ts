import type { RequestHandler, Response } from 'express';
import type { DataSource } from 'typeorm';
import { User } from './entities/User.ts';
import type { Role } from './entities/User.ts';
import { ForbiddenError, UnauthorizedError } from './errors.ts';

/**
 * Lets only a signed-in account through, and leaves it for the route (see `currentUser`). The
 * account is read from the database on every request: a role that changed, or an account that
 * left, takes effect at once.
 */
export function requireUser(dataSource: DataSource): RequestHandler {
  return async (req, res, next) => {
    const id = req.session.userId;
    const user = id === undefined ? null : await dataSource.getRepository(User).findOneBy({ id });
    if (!user) {
      next(new UnauthorizedError());
      return;
    }
    res.locals.user = user;
    next();
  };
}

/** After requireUser: lets through only the roles named. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (_req, res, next) => {
    next(roles.includes(currentUser(res).role) ? undefined : new ForbiddenError());
  };
}

/** The account of the request, on a route behind requireUser. */
export function currentUser(res: Response): User {
  return res.locals.user as User;
}
