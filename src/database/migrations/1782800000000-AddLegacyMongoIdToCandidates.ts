import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLegacyMongoIdToCandidates1782800000000
  implements MigrationInterface
{
  name = 'AddLegacyMongoIdToCandidates1782800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_jp_candidates_legacy_mongo_id_unique"
      ON "jp_candidates" ("legacy_mongo_id")
      WHERE "legacy_mongo_id" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_jp_candidates_legacy_mongo_id_unique"',
    );
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      DROP COLUMN IF EXISTS "legacy_mongo_id"
    `);
  }
}
