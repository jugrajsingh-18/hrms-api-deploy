import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeavePolicies1782000000001
  implements MigrationInterface
{
  name = 'CreateLeavePolicies1782000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_policies" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "leave_type_id" uuid NOT NULL,
        "name" varchar NOT NULL,
        "effective_from" date NOT NULL,
        "effective_to" date NOT NULL,
        "carry_forward_date" date NOT NULL,
        "is_paid" boolean NOT NULL,
        "is_half_day_allowed" boolean NOT NULL,
        "sandwich_rule" boolean NOT NULL,
        "requires_document" boolean NOT NULL,
        "min_notice_days" smallint NOT NULL,
        "benefit_min_service_months" smallint,
        "leave_policy_rules" jsonb NOT NULL,
        "leave_eligibility_rules" jsonb NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "deleted_at" timestamptz,
        "updated_by" uuid,
        "created_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_leave_policies_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_leave_policies_leave_types"
          FOREIGN KEY ("leave_type_id")
          REFERENCES "leave_types"("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_policies_active_period"
      ON "leave_policies" ("leave_type_id", "effective_from", "effective_to")
      WHERE "is_active" = true AND "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_policies_type_name"
      ON "leave_policies" (
        "leave_type_id",
        LOWER("name")
      )
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_leave_policies_type_name"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_policies_active_period"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "leave_policies"');
  }
}
