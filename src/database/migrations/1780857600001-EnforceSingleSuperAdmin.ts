import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnforceSingleSuperAdmin1780857600001
  implements MigrationInterface
{
  name = 'EnforceSingleSuperAdmin1780857600001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_single_super_admin"
      ON "users" ("is_super_admin")
      WHERE "is_super_admin" = true AND "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_users_single_super_admin"');
  }
}
