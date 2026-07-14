import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeRoleAssignments1781510400002
  implements MigrationInterface
{
  name = 'NormalizeRoleAssignments1781510400002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "role_user_permissions" (
        "role_id",
        "user_id",
        "permissions",
        "created_at",
        "updated_at"
      )
      SELECT DISTINCT
        roles."id",
        users."id",
        NULL::jsonb,
        now(),
        now()
      FROM "users"
      CROSS JOIN LATERAL json_array_elements_text(
        CASE
          WHEN json_typeof("users"."role_ids") = 'array'
          THEN "users"."role_ids"
          ELSE '[]'::json
        END
      ) AS user_roles(role_id_text)
      INNER JOIN "roles" ON "roles"."id"::text = user_roles.role_id_text
      WHERE "users"."role_ids" IS NOT NULL
    `);

    await queryRunner.query(`
      DELETE FROM "role_user_permissions" current_assignment
      USING "role_user_permissions" duplicate_assignment
      WHERE current_assignment.ctid < duplicate_assignment.ctid
        AND current_assignment."user_id" = duplicate_assignment."user_id"
        AND current_assignment."role_id" = duplicate_assignment."role_id"
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_role_user_permissions_user_role"
      ON "role_user_permissions" ("user_id", "role_id")
    `);

    await queryRunner.query(
      'ALTER TABLE "users" DROP COLUMN IF EXISTS "role_ids"',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role_ids" json',
    );
    await queryRunner.query(`
      UPDATE "users"
      SET "role_ids" = role_assignments.role_ids
      FROM (
        SELECT
          "user_id",
          json_agg("role_id"::text ORDER BY "role_id"::text) AS role_ids
        FROM "role_user_permissions"
        GROUP BY "user_id"
      ) AS role_assignments
      WHERE "users"."id" = role_assignments."user_id"
    `);
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_role_user_permissions_user_role"',
    );
  }
}
