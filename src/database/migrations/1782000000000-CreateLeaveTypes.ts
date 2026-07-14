import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveTypes1782000000000 implements MigrationInterface {
  name = 'CreateLeaveTypes1782000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_types" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "code" varchar NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "color_hex" varchar,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_leave_types_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_types_code"
      ON "leave_types" ("code")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_types_name"
      ON "leave_types" ("name")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_types_color_hex"
      ON "leave_types" ("color_hex")
      WHERE "deleted_at" IS NULL AND "color_hex" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_leave_types_color_hex"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_leave_types_name"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_leave_types_code"');
    await queryRunner.query('DROP TABLE IF EXISTS "leave_types"');
  }
}
