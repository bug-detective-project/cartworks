import { afterEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDataSource } from './data-source.ts';
import { testDatabaseUrl } from './test/database.ts';

describe('the migrations', () => {
  let open: DataSource | undefined;
  afterEach(async () => {
    await open?.destroy();
    open = undefined;
  });

  it('leave the database exactly as the entities describe it', async () => {
    const url = await testDatabaseUrl();
    open = createDataSource(url);
    await open.initialize();
    await open.dropDatabase();
    await open.runMigrations();
    // What TypeORM would still change to make the tables match the entities: nothing.
    const pending = await open.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((query) => query.query)).toEqual([]);
  });
});
