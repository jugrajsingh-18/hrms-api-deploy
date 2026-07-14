import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveAllocationRuns1782100000000
  implements MigrationInterface
{
  name = 'CreateLeaveAllocationRuns1782100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_allocation_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "event_type" varchar NOT NULL,
        "status" varchar NOT NULL,
        "idempotency_key" varchar NOT NULL,
        "payload" jsonb,
        "processed_count" int NOT NULL DEFAULT 0,
        "skipped_count" int NOT NULL DEFAULT 0,
        "failed_count" int NOT NULL DEFAULT 0,
        "failure_details" jsonb,
        "started_at" timestamptz,
        "completed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "created_by" uuid,
        CONSTRAINT "PK_leave_allocation_runs_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_leave_allocation_runs_idempotency_key" UNIQUE ("idempotency_key")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_allocation_runs_event_type_status"
      ON "leave_allocation_runs" ("event_type", "status")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_allocation_runs_created_at"
      ON "leave_allocation_runs" ("created_at" DESC)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_leave_allocation_runs_running_policy"
      ON "leave_allocation_runs" ((payload->>'leavePolicyId'))
      WHERE status = 'running'
        AND event_type = 'yearly_leave_balance_allocation'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "UQ_leave_allocation_runs_running_policy"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_allocation_runs_created_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_allocation_runs_event_type_status"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "leave_allocation_runs"');
  }
}
