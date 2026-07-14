import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeLeaveEligibilityRulesNullable1783000000000
  implements MigrationInterface
{
  name = 'MakeLeaveEligibilityRulesNullable1783000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "leave_policies"
      ALTER COLUMN "leave_eligibility_rules" DROP NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "leave_policies"
      SET "leave_eligibility_rules" = '{"operator":"OR","rules":[{"field":"id","operator":"eq","value":"__none__"},{"field":"id","operator":"neq","value":"__none__"}]}'
      WHERE "leave_eligibility_rules" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "leave_policies"
      ALTER COLUMN "leave_eligibility_rules" SET NOT NULL
    `);
  }
}
