import { afterEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { createDataSource } from './data-source.ts';
import { Init1764200000000 } from './migrations/1764200000000-Init.ts';
import { testDatabaseUrl } from './test/database.ts';

/** The three shapes the old single-line address had. */
const LEGACY = [
  ['Home', '214 Haywood Rd, Apt 3B, Asheville, NC 28806'],
  ['Work', '45 Patton Ave, Asheville, NC 28801'],
  ['Cabin', '  9  Elk Mountain Rd ,  Unit  2 ,  Weaverville ,  NC   28787 '],
];

describe('the migrations', () => {
  let open: DataSource | undefined;
  afterEach(async () => {
    await open?.destroy();
    open = undefined;
  });

  /** A database at the first migration only, with one customer and the legacy addresses. */
  async function beforeTheSplit(): Promise<string> {
    const url = await testDatabaseUrl();
    const first = createDataSource(url, [Init1764200000000]);
    await first.initialize();
    await first.dropDatabase();
    await first.runMigrations();
    await first.query(
      `insert into users (email, name, password_hash, role, joined_on) values ('maya@example.com', 'Maya', 'x', 'customer', '2025-06-22')`,
    );
    for (const [label, line] of LEGACY) {
      await first.query(`insert into addresses (user_id, label, line, is_default) values (1, $1, $2, false)`, [label, line]);
    }
    await first.destroy();
    return url;
  }

  const columnsOf = async (dataSource: DataSource, table: string): Promise<string[]> =>
    (
      await dataSource.query(`select column_name from information_schema.columns where table_name = $1 order by column_name`, [table])
    ).map((row: { column_name: string }) => row.column_name);

  it('splits every legacy address line and drops the old column', async () => {
    open = createDataSource(await beforeTheSplit());
    await open.initialize();
    await open.runMigrations();

    expect(await open.query('select label, street, unit, city, state, zip from addresses order by id')).toEqual([
      { label: 'Home', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806' },
      { label: 'Work', street: '45 Patton Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28801' },
      { label: 'Cabin', street: '9 Elk Mountain Rd', unit: 'Unit 2', city: 'Weaverville', state: 'NC', zip: '28787' },
    ]);
    expect(await columnsOf(open, 'addresses')).toEqual(['city', 'id', 'is_default', 'label', 'state', 'street', 'unit', 'user_id', 'zip']);
  });

  it('reverting the split brings the line back', async () => {
    open = createDataSource(await beforeTheSplit());
    await open.initialize();
    await open.runMigrations();
    await open.undoLastMigration();

    expect(await open.query('select line from addresses order by id')).toEqual([
      { line: '214 Haywood Rd, Apt 3B, Asheville, NC 28806' },
      { line: '45 Patton Ave, Asheville, NC 28801' },
      { line: '9 Elk Mountain Rd, Unit 2, Weaverville, NC 28787' },
    ]);
    expect(await columnsOf(open, 'addresses')).toEqual(['id', 'is_default', 'label', 'line', 'user_id']);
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
