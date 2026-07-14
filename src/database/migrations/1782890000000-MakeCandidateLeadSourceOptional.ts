import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeCandidateLeadSourceOptional1782890000000
  implements MigrationInterface
{
  name = 'MakeCandidateLeadSourceOptional1782890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "lead_source" DROP NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "jp_candidates"
      SET "lead_source" = 'Unknown'
      WHERE "lead_source" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "lead_source" SET NOT NULL
    `);
  }
}
