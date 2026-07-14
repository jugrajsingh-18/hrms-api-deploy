import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reconciles environments where the leave "event_queue" table and the job
 * portal "event_queue" table collided (both migrations issued
 * CREATE TABLE IF NOT EXISTS "event_queue" with different schemas, so whichever
 * ran first won and the other silently no-op'd).
 *
 * Desired end state:
 *   - "leave_allocation_runs" -> leave allocation run ledger (leave schema + data)
 *   - "event_queue"           -> job portal notification event bus (job portal schema)
 *
 * This migration only acts when "event_queue" is still carrying the leave
 * schema (detected via the "event_type" column). On correctly provisioned /
 * fresh databases it is a no-op.
 */
export class SplitLeaveAllocationRunsFromEventQueue1783650000000
  implements MigrationInterface
{
  name = 'SplitLeaveAllocationRunsFromEventQueue1783650000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const eventQueueIsLeaveSchema = await queryRunner.query(`
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'event_queue'
        AND column_name = 'event_type'
      LIMIT 1
    `);

    if (!eventQueueIsLeaveSchema.length) {
      // "event_queue" already has the job portal schema (or does not exist yet
      // and will be created by the notification migration). Nothing to repair.
      return;
    }

    // 1. Make sure the leave ledger table exists (leave schema).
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

    // 2. Move any leave run history out of the misused "event_queue" table.
    await queryRunner.query(`
      INSERT INTO "leave_allocation_runs" (
        "id", "event_type", "status", "idempotency_key", "payload",
        "processed_count", "skipped_count", "failed_count", "failure_details",
        "started_at", "completed_at", "created_at", "updated_at", "created_by"
      )
      SELECT
        "id", "event_type", "status", "idempotency_key", "payload",
        "processed_count", "skipped_count", "failed_count", "failure_details",
        "started_at", "completed_at", "created_at", "updated_at", "created_by"
      FROM "event_queue"
      ON CONFLICT ("id") DO NOTHING
    `);

    // 3. Drop the leave-schema "event_queue" and recreate it as the job portal
    //    notification event bus.
    await queryRunner.query('DROP TABLE "event_queue"');

    await queryRunner.query(`
      CREATE TABLE "event_queue" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "type" varchar NOT NULL,
        "data" jsonb NOT NULL,
        "is_handled" boolean NOT NULL DEFAULT false,
        "is_processing" boolean NOT NULL DEFAULT false,
        "send_immediate" boolean NOT NULL DEFAULT false,
        "retry" integer NOT NULL DEFAULT 0,
        "failure" jsonb,
        "status" varchar NOT NULL DEFAULT 'PENDING',
        "sent_audience" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_event_queue_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_event_queue_claim"
      ON "event_queue" ("status", "is_handled", "is_processing", "created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_event_queue_type_status"
      ON "event_queue" ("type", "status")
    `);
  }

  async down(): Promise<void> {
    // Irreversible data reconciliation; no safe automated down path.
  }
}
