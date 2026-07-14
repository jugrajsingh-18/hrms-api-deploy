import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMongoRefIdToUsers1781770200000
  implements MigrationInterface
{
  name = 'AddMongoRefIdToUsers1781770200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "mongo_ref_id" varchar
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_mongo_ref_id_unique"
      ON "users" ("mongo_ref_id")
      WHERE "mongo_ref_id" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_users_mongo_ref_id_unique"',
    );
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "mongo_ref_id"
    `);
  }
}
