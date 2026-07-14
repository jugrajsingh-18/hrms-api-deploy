import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLeaveApplications1782300000000
  implements MigrationInterface
{
  name = 'CreateLeaveApplications1782300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'leave_application_status_enum'
            AND n.nspname = 'public'
        ) THEN
          CREATE TYPE "leave_application_status_enum" AS ENUM (
            'pending',
            'approved',
            'rejected',
            'cancelled'
          );
        END IF;
      END
      $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "leave_applications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "leave_policy_id" uuid NOT NULL,
        "from_date" date NOT NULL,
        "to_date" date NOT NULL,
        "is_half_day" boolean NOT NULL DEFAULT false,
        "half_day_type" varchar,
        "number_of_days" numeric(5,1) NOT NULL,
        "reason" text NOT NULL,
        "document_url" varchar,
        "leave_policy_snapshot" jsonb NOT NULL,
        "status" "leave_application_status_enum" NOT NULL DEFAULT 'pending',
        "reviewed_by" uuid,
        "reviewed_at" timestamptz,
        "reviewer_comments" text,
        "cancellation_reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz,
        "deleted_at" timestamptz,
        "updated_by" uuid,
        "created_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_leave_applications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_leave_applications_user"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id"),
        CONSTRAINT "FK_leave_applications_leave_policy"
          FOREIGN KEY ("leave_policy_id")
          REFERENCES "leave_policies"("id"),
        CONSTRAINT "FK_leave_applications_reviewer"
          FOREIGN KEY ("reviewed_by")
          REFERENCES "users"("id"),
        CONSTRAINT "CHK_leave_applications_date_range"
          CHECK ("to_date" >= "from_date"),
        CONSTRAINT "CHK_leave_applications_half_day_type"
          CHECK (
            "half_day_type" IS NULL
            OR "half_day_type" IN ('first_half', 'second_half')
          )
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "leave_applications"
      ADD COLUMN IF NOT EXISTS "cancellation_reason" text
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_user_id"
      ON "leave_applications" ("user_id")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_leave_policy_id"
      ON "leave_applications" ("leave_policy_id")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_status"
      ON "leave_applications" ("status")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_date_range"
      ON "leave_applications" ("from_date", "to_date")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_created_at"
      ON "leave_applications" ("created_at")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_leave_applications_reviewed_by"
      ON "leave_applications" ("reviewed_by")
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_reviewed_by"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_created_at"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_date_range"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_status"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_leave_policy_id"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_leave_applications_user_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "leave_applications"');
    await queryRunner.query(
      'DROP TYPE IF EXISTS "leave_application_status_enum"',
    );
  }
}
