import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropLegacyCandidateBoardIds1782367300000
  implements MigrationInterface
{
  name = 'DropLegacyCandidateBoardIds1782367300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      DROP COLUMN IF EXISTS "board_ids"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ADD COLUMN IF NOT EXISTS "board_ids" jsonb
    `);
  }
}
