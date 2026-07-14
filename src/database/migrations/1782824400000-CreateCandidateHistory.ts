import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCandidateHistory1782824400000
  implements MigrationInterface
{
  name = 'CreateCandidateHistory1782824400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_candidate_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "legacy_mongo_id" varchar,
        "candidate_id" uuid NOT NULL,
        "action" varchar(255) NOT NULL,
        "old_value" text,
        "new_value" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_jp_candidate_history_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_jp_candidate_history_candidate_id" FOREIGN KEY ("candidate_id")
          REFERENCES "jp_candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_history_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_history_updated_by" FOREIGN KEY ("updated_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_history_deleted_by" FOREIGN KEY ("deleted_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_candidate_id" ON "jp_candidate_history" ("candidate_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_action" ON "jp_candidate_history" ("action")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_created_by" ON "jp_candidate_history" ("created_by")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_created_at" ON "jp_candidate_history" ("created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_deleted_at" ON "jp_candidate_history" ("deleted_at")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_jp_candidate_history_legacy_mongo_id_unique" ON "jp_candidate_history" ("legacy_mongo_id") WHERE "legacy_mongo_id" IS NOT NULL',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_legacy_mongo_id_unique"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_created_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_deleted_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_created_by"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_action"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_history_candidate_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "jp_candidate_history"');
  }
}
