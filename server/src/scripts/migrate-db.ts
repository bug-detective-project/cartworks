import { databaseUrl } from '../config.ts';
import { migrateDatabase, openDatabase } from '../db.ts';

/** npm run db:migrate: the migrations still to apply, on the data that is there. */
try {
  const dataSource = await openDatabase(databaseUrl());
  const applied = await migrateDatabase(dataSource);
  await dataSource.destroy();
  console.log(applied.length === 0 ? 'The database is up to date: nothing to migrate.' : `Migrated: ${applied.join(', ')}.`);
} catch (error) {
  // Only the cause: a stack of the driver says nothing to whoever runs the command.
  let cause: unknown = error;
  while (cause instanceof Error && cause.cause) {
    cause = cause.cause;
  }
  console.error(`Could not migrate the database: ${cause instanceof Error ? cause.message : String(cause)}`);
  process.exitCode = 1;
}
