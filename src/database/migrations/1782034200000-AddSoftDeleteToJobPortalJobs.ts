import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSoftDeleteToJobPortalJobs1782034200000
  implements MigrationInterface
{
  name = 'AddSoftDeleteToJobPortalJobs1782034200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_jobs"
      ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS "deleted_by" uuid
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'FK_jp_jobs_deleted_by'
        ) THEN
          ALTER TABLE "jp_jobs"
          ADD CONSTRAINT "FK_jp_jobs_deleted_by"
          FOREIGN KEY ("deleted_by")
          REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END
      $$;
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_jobs_deleted_at" ON "jp_jobs" ("deleted_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_jobs_created_at" ON "jp_jobs" ("created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_jp_jobs_is_open" ON "jp_jobs" ("is_open")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_jobs_is_open"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_jobs_created_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_jobs_deleted_at"',
    );
    await queryRunner.query(
      'ALTER TABLE "jp_jobs" DROP CONSTRAINT IF EXISTS "FK_jp_jobs_deleted_by"',
    );
    await queryRunner.query(`
      ALTER TABLE "jp_jobs"
      DROP COLUMN IF EXISTS "deleted_by",
      DROP COLUMN IF EXISTS "deleted_at"
    `);
  }
}
