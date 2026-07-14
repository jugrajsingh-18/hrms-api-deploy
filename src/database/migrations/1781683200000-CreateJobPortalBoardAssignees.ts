import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobPortalBoardAssignees1781683200000
  implements MigrationInterface
{
  name = 'CreateJobPortalBoardAssignees1781683200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_board_assignees" (
        "board_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "has_secure_access" boolean NOT NULL DEFAULT false,
        "assigned_at" timestamptz NOT NULL DEFAULT now(),
        "assigned_by" uuid NOT NULL,
        CONSTRAINT "PK_jp_board_assignees_board_id_user_id" PRIMARY KEY ("board_id", "user_id"),
        CONSTRAINT "FK_jp_board_assignees_board_id" FOREIGN KEY ("board_id") REFERENCES "jp_boards" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_jp_board_assignees_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_jp_board_assignees_assigned_by" FOREIGN KEY ("assigned_by") REFERENCES "users" ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_jp_board_assignees_user_id"
      ON "jp_board_assignees" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_jp_board_assignees_assigned_by"
      ON "jp_board_assignees" ("assigned_by")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_board_assignees_assigned_by"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_board_assignees_user_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "jp_board_assignees"');
  }
}
