import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuditLogs1781510400000 implements MigrationInterface {
  name = 'CreateAuditLogs1781510400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "actor_user_id" uuid,
        "actor_role_snapshot" varchar,
        "module" varchar NOT NULL,
        "entity_type" varchar NOT NULL,
        "entity_id" uuid NOT NULL,
        "action" varchar NOT NULL,
        "diff_jsonb" jsonb,
        "ip_address" varchar,
        "user_agent" text,
        "request_id" uuid,
        "source" varchar NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_audit_logs_actor_user_id" FOREIGN KEY ("actor_user_id")
          REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_audit_logs_actor_user_id" ON "audit_logs" ("actor_user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_audit_logs_entity" ON "audit_logs" ("entity_type", "entity_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_audit_logs_module_action" ON "audit_logs" ("module", "action")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_audit_logs_request_id" ON "audit_logs" ("request_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_audit_logs_created_at" ON "audit_logs" ("created_at" DESC)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_audit_logs_created_at"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_audit_logs_request_id"');
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_audit_logs_module_action"',
    );
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_audit_logs_entity"');
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_audit_logs_actor_user_id"',
    );
    await queryRunner.query('DROP TABLE IF EXISTS "audit_logs"');
  }
}
