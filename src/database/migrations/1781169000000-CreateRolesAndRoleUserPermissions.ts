import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRolesAndRoleUserPermissions1781169000000
  implements MigrationInterface
{
  name = 'CreateRolesAndRoleUserPermissions1781169000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "roles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "description" text,
        "identifier" varchar NOT NULL,
        "default_permissions" jsonb,
        CONSTRAINT "PK_roles_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "role_user_permissions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "role_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "permissions" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_role_user_permissions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_role_user_permissions_role_id" FOREIGN KEY ("role_id")
          REFERENCES "roles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_role_user_permissions_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_role_user_permissions_role_id" ON "role_user_permissions" ("role_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_role_user_permissions_user_id" ON "role_user_permissions" ("user_id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_role_user_permissions_user_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_role_user_permissions_role_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "role_user_permissions"');
    await queryRunner.query('DROP TABLE IF EXISTS "roles"');
  }
}
