import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { legacyDatabase } from './prepare.ts';

describe('the database a ticket asks Gate 2 to start from', () => {
  const made: string[] = [];
  afterEach(() => {
    made.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
  });

  /** A ticket package and a support folder with one SQL file, `old-shop.sql`. */
  function folders(prepare?: string): { packageDir: string; supportDir: string } {
    const root = mkdtempSync(join(tmpdir(), 'cartworks-prepare-'));
    made.push(root);
    const [packageDir, supportDir] = [join(root, 'ticket'), join(root, 'support')];
    mkdirSync(join(packageDir, 'gate2'), { recursive: true });
    mkdirSync(supportDir);
    writeFileSync(join(supportDir, 'old-shop.sql'), 'select 1;');
    if (prepare !== undefined) {
      writeFileSync(join(packageDir, 'gate2', 'prepare.json'), prepare);
    }
    return { packageDir, supportDir };
  }

  it('is none for a ticket without gate2/prepare.json: the sample shop', async () => {
    const { packageDir, supportDir } = folders();
    expect(await legacyDatabase(packageDir, supportDir)).toBeUndefined();
  });

  it('is the SQL file of the support folder the ticket names', async () => {
    const { packageDir, supportDir } = folders('{ "database": "old-shop" }');
    expect(await legacyDatabase(packageDir, supportDir)).toBe(join(supportDir, 'old-shop.sql'));
  });

  it.each([
    ['no name', '{}'],
    ['a name that is not text', '{ "database": 7 }'],
    ['a path instead of a name', '{ "database": "../old-shop" }'],
    ['a name with capitals', '{ "database": "Old-Shop" }'],
    ['something that is not JSON', 'old-shop'],
  ])('refuses %s, saying what the file must hold, instead of falling back to the sample shop', async (_what, prepare) => {
    const { packageDir, supportDir } = folders(prepare);
    await expect(legacyDatabase(packageDir, supportDir)).rejects.toThrow(/gate2\/prepare\.json must be \{ "database": "<name>" \}/);
  });

  it('refuses a name with no SQL file, naming the file it looked for', async () => {
    const { packageDir, supportDir } = folders('{ "database": "older-shop" }');
    await expect(legacyDatabase(packageDir, supportDir)).rejects.toThrow('support/older-shop.sql does not exist');
  });
});
