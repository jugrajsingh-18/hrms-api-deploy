import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersAndUserSessions1780857600000
  implements MigrationInterface
{
  name = 'CreateUsersAndUserSessions1780857600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "username" varchar,
        "work_email" varchar NOT NULL,
        "employee_code" varchar,
        "password_hash" varchar NOT NULL,
        "is_super_admin" boolean NOT NULL DEFAULT false,
        "department_id" uuid,
        "designation_id" uuid,
        "manager_id" uuid,
        "source_of_hire" varchar,
        "employment_type" varchar,
        "employment_status" varchar,
        "joining_date" date,
        "probation_end_date" date,
        "confirmation_date" date,
        "last_working_day" date,
        "work_location" varchar,
        "first_name" varchar(100) NOT NULL,
        "last_name" varchar(100) NOT NULL,
        "personal_email" varchar(255),
        "personal_phone" varchar(20),
        "date_of_birth" date,
        "gender" varchar,
        "marital_status" varchar,
        "personal_details" jsonb,
        "work_experience" jsonb,
        "education_details" jsonb,
        "dependent" jsonb,
        "role_ids" json,
        "last_login_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_work_email" UNIQUE ("work_email"),
        CONSTRAINT "UQ_users_employee_code" UNIQUE ("employee_code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_sessions" (
        "id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "refresh_token_hash" varchar(64) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "device_type" varchar,
        "device_name" varchar(255),
        "ip_address" varchar,
        "user_agent" text,
        "last_active_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "revoked_at" timestamptz,
        CONSTRAINT "PK_user_sessions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_sessions_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_user_sessions_user_id" ON "user_sessions" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_user_sessions_expires_at" ON "user_sessions" ("expires_at")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_user_sessions_expires_at"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_user_sessions_user_id"');
    await queryRunner.query('DROP TABLE IF EXISTS "user_sessions"');
    await queryRunner.query('DROP TABLE IF EXISTS "users"');
  }
}
