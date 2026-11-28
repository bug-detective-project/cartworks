import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { onMain } from './services.test.ts';

const sql = readFileSync(join(import.meta.dirname, 'legacy-addresses.sql'), 'utf8');
const lines = sql.split('\n');

describe('the database the migration ticket starts from', () => {
  it('has the schema of the first migration of main, statement by statement', () => {
    const init = onMain('server/src/migrations/1764200000000-Init.ts');
    const up = init.slice(init.indexOf('async up'), init.indexOf('async down'));
    const statements = [...up.matchAll(/queryRunner\.query\(\s*`([^`]+)`/g)].map((match) => `${match[1]};`);
    expect(statements.length).toBeGreaterThan(10);
    const schema = lines.filter((line) => /^(CREATE|ALTER) /.test(line) && !line.startsWith('CREATE SCHEMA') && !line.includes('"migrations"'));
    expect(schema).toEqual(statements);
  });

  it('records the first migration as applied, and no other', () => {
    expect(lines.filter((line) => line.startsWith('INSERT INTO "migrations"'))).toEqual([`INSERT INTO "migrations" ("timestamp", "name") VALUES (1764200000000, 'Init1764200000000');`]);
  });

  it('keeps every address on one line of text, with and without a unit and with stray spaces', () => {
    const addresses = lines.filter((line) => line.startsWith('INSERT INTO "addresses" ("user_id", "label", "line", "is_default")'));
    expect(addresses).toHaveLength(9);
    expect(addresses.some((line) => line.includes(`'45 Patton Ave, Suite 200, Asheville, NC 28801'`))).toBe(true);
    expect(addresses.some((line) => line.includes(`'502 Merrimon Ave, Asheville, NC 28804'`))).toBe(true);
    expect(addresses.some((line) => line.includes(`'  9  Elk Mountain Rd ,  Unit  2 ,  Weaverville ,  NC   28787 '`))).toBe(true);
  });

  it('starts from nothing: whatever the database held is dropped first', () => {
    expect(lines.filter((line) => line !== '' && !line.startsWith('--')).slice(0, 2)).toEqual(['DROP SCHEMA IF EXISTS public CASCADE;', 'CREATE SCHEMA public;']);
  });
});
