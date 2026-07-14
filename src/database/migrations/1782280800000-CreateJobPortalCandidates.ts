import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobPortalCandidates1782280800000
  implements MigrationInterface
{
  name = 'CreateJobPortalCandidates1782280800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_candidates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(150) NOT NULL,
        "email" varchar(255) NOT NULL,
        "contact" varchar(30) NOT NULL,
        "candidate_applied_for" uuid,
        "lead_source" varchar(100) NOT NULL,
        "experience" numeric(10,2) NOT NULL,
        "file_path" text,
        "current_job_location" varchar(150),
        "notice_period" numeric(10,2),
        "current_organization" varchar(255),
        "current_ctc" numeric(12,2),
        "expected_ctc" numeric(12,2),
        "previous_position" varchar(255),
        "ref_name" varchar(255),
        "status" varchar(100),
        "sub_status" varchar(100),
        "additional_info" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_jp_candidates_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_jp_candidates_candidate_applied_for" FOREIGN KEY ("candidate_applied_for")
          REFERENCES "jp_jobs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidates_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidates_updated_by" FOREIGN KEY ("updated_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidates_deleted_by" FOREIGN KEY ("deleted_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_candidate_assignments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "candidate_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_jp_candidate_assignments_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_jp_candidate_assignments_candidate_user" UNIQUE ("candidate_id", "user_id"),
        CONSTRAINT "FK_jp_candidate_assignments_candidate_id" FOREIGN KEY ("candidate_id")
          REFERENCES "jp_candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_assignments_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_assignments_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_assignments_updated_by" FOREIGN KEY ("updated_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "jp_candidate_secure_access" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "candidate_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_jp_candidate_secure_access_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_jp_candidate_secure_access_candidate_user" UNIQUE ("candidate_id", "user_id"),
        CONSTRAINT "FK_jp_candidate_secure_access_candidate_id" FOREIGN KEY ("candidate_id")
          REFERENCES "jp_candidates"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_secure_access_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_secure_access_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_jp_candidate_secure_access_updated_by" FOREIGN KEY ("updated_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidates_deleted_at" ON "jp_candidates" ("deleted_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidates_created_at" ON "jp_candidates" ("created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidates_candidate_applied_for" ON "jp_candidates" ("candidate_applied_for")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_assignments_candidate_id" ON "jp_candidate_assignments" ("candidate_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_assignments_user_id" ON "jp_candidate_assignments" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_secure_access_candidate_id" ON "jp_candidate_secure_access" ("candidate_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_secure_access_user_id" ON "jp_candidate_secure_access" ("user_id")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_secure_access_user_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_secure_access_candidate_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_assignments_user_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidate_assignments_candidate_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidates_candidate_applied_for"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidates_created_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidates_deleted_at"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "jp_candidate_secure_access"');
    await queryRunner.query('DROP TABLE IF EXISTS "jp_candidate_assignments"');
    await queryRunner.query('DROP TABLE IF EXISTS "jp_candidates"');
  }
}
