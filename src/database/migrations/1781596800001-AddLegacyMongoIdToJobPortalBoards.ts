import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLegacyMongoIdToJobPortalBoards1781596800001 implements MigrationInterface {
  name = 'AddLegacyMongoIdToJobPortalBoards1781596800001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_boards"
      ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar(24)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_jp_boards_legacy_mongo_id"
      ON "jp_boards" ("legacy_mongo_id")
      WHERE "legacy_mongo_id" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_jp_boards_legacy_mongo_id"',
    );
    await queryRunner.query(`
      ALTER TABLE "jp_boards"
      DROP COLUMN IF EXISTS "legacy_mongo_id"
    `);
  }
}
