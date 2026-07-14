import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandCandidateAssignmentPrimaryKey1782813600000
  implements MigrationInterface
{
  name = 'ExpandCandidateAssignmentPrimaryKey1782813600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_assignments_candidate_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD CONSTRAINT "PK_jp_candidate_assignments_candidate_user_board"
      PRIMARY KEY ("candidate_id", "user_id", "board_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_assignments_candidate_user_board"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD CONSTRAINT "PK_jp_candidate_assignments_candidate_user"
      PRIMARY KEY ("candidate_id", "user_id")
    `);
  }
}
