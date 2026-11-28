import { afterEach, describe, expect, it } from 'vitest';
import type { DataSource, MigrationInterface, QueryRunner } from 'typeorm';
import { createDataSource } from './data-source.ts';
import { migrateDatabase } from './db.ts';
import { Init1764200000000 } from './migrations/1764200000000-Init.ts';
import { testDatabaseUrl } from './test/database.ts';

/** A migration only this test knows: it stands for whatever comes after the first one. */
class Newsletter1999999999999 implements MigrationInterface {
  name = 'Newsletter1999999999999';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD "newsletter" boolean NOT NULL DEFAULT false`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "newsletter"`);
  }
}

describe('npm run db:migrate', () => {
  let open: DataSource | undefined;
  afterEach(async () => {
    await open?.destroy();
    open = undefined;
  });

  /** A database at the first migration, with one account in it. */
  async function atTheFirstMigration(): Promise<string> {
    const url = await testDatabaseUrl();
    const first = createDataSource(url, [Init1764200000000]);
    await first.initialize();
    await first.dropDatabase();
    expect(await migrateDatabase(first)).toEqual(['Init1764200000000']);
    await first.query(`insert into users (email, name, password_hash, role, joined_on) values ('maya@example.com', 'Maya', 'x', 'customer', '2025-06-22')`);
    await first.destroy();
    return url;
  }

  it('applies only what is pending and keeps the data that is there', async () => {
    open = createDataSource(await atTheFirstMigration(), [Init1764200000000, Newsletter1999999999999]);
    await open.initialize();

    expect(await migrateDatabase(open)).toEqual(['Newsletter1999999999999']);
    expect(await open.query('select email, newsletter from users')).toEqual([{ email: 'maya@example.com', newsletter: false }]);
  });

  it('does nothing when every migration was already applied', async () => {
    open = createDataSource(await atTheFirstMigration(), [Init1764200000000]);
    await open.initialize();

    expect(await migrateDatabase(open)).toEqual([]);
    expect(await open.query('select count(*)::int as accounts from users')).toEqual([{ accounts: 1 }]);
  });
});
