import { createRequire } from 'node:module';
import { join } from 'node:path';

interface PgClient {
  connect(): Promise<void>;
  query(sql: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
  end(): Promise<void>;
}

/**
 * Rows of the database the app under test runs on, for the one ticket whose deliverable is how
 * the data is stored (a migration): the API answers the same before and after it. Read with the
 * `pg` of the project itself (QA_APP_DIR), on the DATABASE_URL of the run.
 */
export async function rows<Row>(sql: string, values: unknown[] = []): Promise<Row[]> {
  const { QA_APP_DIR: app, DATABASE_URL: url } = process.env;
  if (!app || !url) {
    throw new Error('Reading the database needs QA_APP_DIR and DATABASE_URL (the QA program sets both)');
  }
  const pg = createRequire(join(app, 'server', 'package.json'))('pg') as { Client: new (options: { connectionString: string }) => PgClient };
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(sql, values)).rows as Row[];
  } finally {
    await client.end();
  }
}
