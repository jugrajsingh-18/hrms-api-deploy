import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaritalStatusToUsers1782000000010
  implements MigrationInterface
{
  name = 'AddMaritalStatusToUsers1782000000010';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "marital_status" varchar
    `);

    // Backfill from personal_details JSON where it previously lived.
    await queryRunner.query(`
      UPDATE "users"
      SET "marital_status" = "personal_details" ->> 'marital_status'
      WHERE "marital_status" IS NULL
        AND "personal_details" ? 'marital_status'
    `);

    // Remove the now-duplicated key from personal_details.
    await queryRunner.query(`
      UPDATE "users"
      SET "personal_details" = "personal_details" - 'marital_status'
      WHERE "personal_details" ? 'marital_status'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Move it back into personal_details before dropping the column.
    await queryRunner.query(`
      UPDATE "users"
      SET "personal_details" = COALESCE("personal_details", '{}'::jsonb)
        || jsonb_build_object('marital_status', "marital_status")
      WHERE "marital_status" IS NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "marital_status"
    `);
  }
}
