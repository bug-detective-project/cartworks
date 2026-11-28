import pg from 'pg';
import type { DataSource } from 'typeorm';
import { databaseUrl } from '../config.ts';
import { createDataSource } from '../data-source.ts';

/** The tests never touch the database of DATABASE_URL: they use this one, on the same server. */
const TEST_DATABASE = 'cartworks_test';

/** The address of the test database, created the first time it is asked for. */
export async function testDatabaseUrl(): Promise<string> {
  const url = new URL(databaseUrl());
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    const found = await client.query('select 1 from pg_database where datname = $1', [TEST_DATABASE]);
    if (found.rowCount === 0) {
      await client.query(`create database ${TEST_DATABASE}`);
    }
  } finally {
    await client.end();
  }
  url.pathname = `/${TEST_DATABASE}`;
  return url.toString();
}

/** The test database, open. Whoever asks resets it and closes it. */
export async function testDataSource(): Promise<DataSource> {
  const dataSource = createDataSource(await testDatabaseUrl());
  await dataSource.initialize();
  return dataSource;
}
