import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnforceUniqueRoles1781169000001 implements MigrationInterface {
  name = 'EnforceUniqueRoles1781169000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "UQ_roles_name" ON "roles" ("name")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "UQ_roles_identifier" ON "roles" ("identifier")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_roles_identifier"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_roles_name"');
  }
}
