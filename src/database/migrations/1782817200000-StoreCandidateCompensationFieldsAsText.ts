import { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreCandidateCompensationFieldsAsText1782817200000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "experience" TYPE character varying(255)
      USING "experience"::text
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "notice_period" TYPE character varying(255)
      USING CASE
        WHEN "notice_period" IS NULL THEN NULL
        ELSE "notice_period"::text
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "current_ctc" TYPE character varying(255)
      USING CASE
        WHEN "current_ctc" IS NULL THEN NULL
        ELSE "current_ctc"::text
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "expected_ctc" TYPE character varying(255)
      USING CASE
        WHEN "expected_ctc" IS NULL THEN NULL
        ELSE "expected_ctc"::text
      END
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "experience" TYPE numeric(10, 2)
      USING COALESCE(NULLIF(substring("experience" from '([0-9]+(?:\\.[0-9]+)?)'), ''), '0')::numeric
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "notice_period" TYPE numeric(10, 2)
      USING CASE
        WHEN "notice_period" IS NULL THEN NULL
        ELSE NULLIF(substring("notice_period" from '([0-9]+(?:\\.[0-9]+)?)'), '')::numeric
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "current_ctc" TYPE numeric(12, 2)
      USING CASE
        WHEN "current_ctc" IS NULL THEN NULL
        ELSE NULLIF(substring("current_ctc" from '([0-9]+(?:\\.[0-9]+)?)'), '')::numeric
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ALTER COLUMN "expected_ctc" TYPE numeric(12, 2)
      USING CASE
        WHEN "expected_ctc" IS NULL THEN NULL
        ELSE NULLIF(substring("expected_ctc" from '([0-9]+(?:\\.[0-9]+)?)'), '')::numeric
      END
    `);
  }
}
