import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobPortalBoards1781596800000
  implements MigrationInterface
{
  name = 'CreateJobPortalBoards1781596800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_boards" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(100) NOT NULL,
        "is_enabled" boolean NOT NULL DEFAULT true,
        "assigned_candidate_count" integer NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_jp_boards_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_jp_boards_created_by" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE SET NULL,
        CONSTRAINT "FK_jp_boards_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users" ("id") ON DELETE SET NULL,
        CONSTRAINT "FK_jp_boards_deleted_by" FOREIGN KEY ("deleted_by") REFERENCES "users" ("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_jp_boards_name"
      ON "jp_boards" (LOWER("name"))
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_jp_boards_name"');
    await queryRunner.query('DROP TABLE IF EXISTS "jp_boards"');
  }
}
