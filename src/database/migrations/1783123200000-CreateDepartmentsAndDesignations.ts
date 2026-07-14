import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDepartmentsAndDesignations1783123200000
  implements MigrationInterface
{
  name = 'CreateDepartmentsAndDesignations1783123200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "departments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(150) NOT NULL,
        "parent_department_id" uuid,
        "head_employee_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_departments_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_departments_parent_department_id"
          FOREIGN KEY ("parent_department_id")
          REFERENCES "departments"("id")
          ON DELETE SET NULL,
        CONSTRAINT "FK_departments_head_employee_id"
          FOREIGN KEY ("head_employee_id")
          REFERENCES "users"("id")
          ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "designations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(150) NOT NULL,
        "department_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_designations_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_designations_department_id"
          FOREIGN KEY ("department_id")
          REFERENCES "departments"("id")
          ON DELETE RESTRICT
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "designations"');
    await queryRunner.query('DROP TABLE IF EXISTS "departments"');
  }
}
