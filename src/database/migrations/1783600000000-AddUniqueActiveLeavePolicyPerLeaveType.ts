import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUniqueActiveLeavePolicyPerLeaveType1783600000000
  implements MigrationInterface
{
  name = 'AddUniqueActiveLeavePolicyPerLeaveType1783600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_policies_one_active_per_type"
      ON "leave_policies" ("leave_type_id")
      WHERE "is_active" = true AND "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_leave_policies_one_active_per_type"',
    );
  }
}
