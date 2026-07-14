import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDisableQuotaProrationToLeavePolicies1783100000000
  implements MigrationInterface
{
  name = 'AddDisableQuotaProrationToLeavePolicies1783100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "leave_policies"
      ADD COLUMN "disable_quota_proration" boolean NOT NULL DEFAULT false
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "leave_policies"
      DROP COLUMN "disable_quota_proration"
    `);
  }
}
