import { createCache } from '../cache.ts';
import { today } from '../clock.ts';
import { databaseUrl, redisUrl } from '../config.ts';
import { openDatabase, resetDatabase } from '../db.ts';

/** npm run db:reset: the sample shop back, whatever state the database is in. */
try {
  const dataSource = await openDatabase(databaseUrl());
  const cache = await createCache(redisUrl());
  // The sessions and the product cache go too: they are about data that no longer exists.
  await resetDatabase(dataSource, today(), cache);
  await dataSource.destroy();
  await cache.close();
  console.log('Database reset: the sample shop is back.');
} catch (error) {
  // Only the cause: a stack of the driver says nothing to whoever runs the command.
  let cause: unknown = error;
  while (cause instanceof Error && cause.cause) {
    cause = cause.cause;
  }
  console.error(`Could not reset the database: ${cause instanceof Error ? cause.message : String(cause)}`);
  process.exitCode = 1;
}
