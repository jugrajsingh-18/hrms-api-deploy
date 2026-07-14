import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveBalances1782000000002 implements MigrationInterface {
  name = 'CreateLeaveBalances1782000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_balances" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "leave_policy_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "allocated_days" numeric(5,1) NOT NULL DEFAULT 0,
        "carry_forward_days" numeric(5,1) NOT NULL DEFAULT 0,
        "used_days" numeric(5,1) NOT NULL DEFAULT 0,
        "remaining_days" numeric(5,1) GENERATED ALWAYS AS
          ("allocated_days" + "carry_forward_days" - "used_days") STORED,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_leave_balances_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_leave_balances_users"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id"),
        CONSTRAINT "FK_leave_balances_leave_policies"
          FOREIGN KEY ("leave_policy_id")
          REFERENCES "leave_policies"("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_balances_user_policy_year"
      ON "leave_balances" ("user_id", "leave_policy_id", "year")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_balances_user_id"
      ON "leave_balances" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_balances_leave_policy_id"
      ON "leave_balances" ("leave_policy_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_balances_year"
      ON "leave_balances" ("year")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_balances_remaining_days"
      ON "leave_balances" ("remaining_days")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_balances_remaining_days"',
    );
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_leave_balances_year"');
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_balances_leave_policy_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_balances_user_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_leave_balances_user_policy_year"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "leave_balances"');
  }
}
