import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowDuplicateCandidateEmails1782800100000
  implements MigrationInterface
{
  name = 'AllowDuplicateCandidateEmails1782800100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_jp_candidates_email_active"',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "UQ_jp_candidates_email_active" ON "jp_candidates" (LOWER("email")) WHERE "deleted_at" IS NULL',
    );
  }
}
