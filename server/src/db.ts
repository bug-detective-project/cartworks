import type { DataSource } from 'typeorm';
import { createDataSource } from './data-source.ts';
import { seedDatabase } from './seed.ts';

/** What the reset needs from the Redis client: to empty the database it is connected to. */
export interface Flushable {
  flushDb(): Promise<unknown>;
}

export async function openDatabase(url: string): Promise<DataSource> {
  const dataSource = createDataSource(url);
  await dataSource.initialize();
  return dataSource;
}

/** True once the tables exist: a new database has none. */
export async function isInitialized(dataSource: DataSource): Promise<boolean> {
  const [row] = await dataSource.query(`select to_regclass('public.users') as users`);
  return row.users !== null;
}

/**
 * Applies the migrations that were not applied yet, in order, and nothing else: the data stays.
 * Gives the names of the ones it ran (none when the database was already up to date).
 */
export async function migrateDatabase(dataSource: DataSource): Promise<string[]> {
  const applied = await dataSource.runMigrations();
  return applied.map((migration) => migration.name);
}

/**
 * The shop as it comes: every table dropped, the migrations run from the first one, the sample
 * data written again, and the sessions and the product cache thrown away.
 */
export async function resetDatabase(dataSource: DataSource, today: string, cache?: Flushable): Promise<void> {
  await dataSource.dropDatabase();
  await dataSource.runMigrations();
  await seedDatabase(dataSource, today);
  await cache?.flushDb();
}
