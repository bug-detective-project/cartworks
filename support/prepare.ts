import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The SQL file a ticket's Gate 2 starts from instead of the sample shop: its gate2/prepare.json
 * says { "database": "<name>" } and the file is <supportDir>/<name>.sql. Undefined when the ticket
 * has no prepare.json. A prepare.json that names nothing usable is an error, never the sample
 * shop: the ticket asked for other data, and its Gate 2 would be judged on the wrong one.
 */
export async function legacyDatabase(packageDir: string, supportDir: string): Promise<string | undefined> {
  const file = join(packageDir, 'gate2', 'prepare.json');
  if (!existsSync(file)) {
    return undefined;
  }
  const text = await readFile(file, 'utf8');
  let database: unknown;
  try {
    database = (JSON.parse(text) as { database?: unknown } | null)?.database;
  } catch {
    // Not JSON: refused below, with what was found.
  }
  if (typeof database !== 'string' || !/^[a-z0-9-]+$/.test(database)) {
    throw new Error(`gate2/prepare.json must be { "database": "<name>" }, with a name of lowercase letters, digits and dashes; it holds ${text.trim().slice(0, 80)}`);
  }
  const sql = join(supportDir, `${database}.sql`);
  if (!existsSync(sql)) {
    throw new Error(`gate2/prepare.json names the database "${database}", and support/${database}.sql does not exist`);
  }
  return sql;
}
