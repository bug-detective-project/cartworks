import type { MigrationInterface, QueryRunner } from 'typeorm';
import { joinAddressLine, splitAddressLine } from '../addressRepository.ts';

/**
 * An address stops being one line of text and becomes street, unit, city, state and ZIP code.
 * Every address written before is carried over: the new columns are created empty, filled from
 * the old line, and only then made required and the old column dropped.
 */
export class SplitAddress1764300000000 implements MigrationInterface {
  name = 'SplitAddress1764300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "addresses" ADD "street" text, ADD "unit" text, ADD "city" text, ADD "state" text, ADD "zip" text`,
    );
    const rows: { id: number; line: string }[] = await queryRunner.query(`SELECT "id", "line" FROM "addresses"`);
    for (const row of rows) {
      const { street, unit, city, state, zip } = splitAddressLine(row.line);
      await queryRunner.query(
        `UPDATE "addresses" SET "street" = $1, "unit" = $2, "city" = $3, "state" = $4, "zip" = $5 WHERE "id" = $6`,
        [street, unit, city, state, zip, row.id],
      );
    }
    for (const column of ['street', 'city', 'state', 'zip']) {
      await queryRunner.query(`ALTER TABLE "addresses" ALTER COLUMN "${column}" SET NOT NULL`);
    }
    await queryRunner.query(`ALTER TABLE "addresses" DROP COLUMN "line"`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "addresses" ADD "line" text`);
    const rows: { id: number; street: string; unit: string | null; city: string; state: string; zip: string }[]
      = await queryRunner.query(`SELECT "id", "street", "unit", "city", "state", "zip" FROM "addresses"`);
    for (const row of rows) {
      await queryRunner.query(`UPDATE "addresses" SET "line" = $1 WHERE "id" = $2`, [joinAddressLine(row), row.id]);
    }
    await queryRunner.query(`ALTER TABLE "addresses" ALTER COLUMN "line" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "addresses" DROP COLUMN "street", DROP COLUMN "unit", DROP COLUMN "city", DROP COLUMN "state", DROP COLUMN "zip"`,
    );
  }
}
