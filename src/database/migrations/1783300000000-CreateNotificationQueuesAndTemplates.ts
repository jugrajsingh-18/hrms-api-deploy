import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationQueuesAndTemplates1783300000000
  implements MigrationInterface
{
  name = 'CreateNotificationQueuesAndTemplates1783300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "event_queue" (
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

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_queue" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "event_id" uuid NOT NULL,
        "recipient_user_id" uuid NOT NULL,
        "channel" varchar NOT NULL,
        "type" varchar NOT NULL,
        "is_sent" boolean NOT NULL DEFAULT false,
        "is_immediate" boolean NOT NULL DEFAULT false,
        "body" text NOT NULL,
        "retry" integer NOT NULL DEFAULT 0,
        "status" varchar NOT NULL DEFAULT 'PENDING',
        "subject" varchar NOT NULL,
        "contact" varchar,
        "link_url" varchar,
        "failure" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "created_by" uuid,
        "updated_by" uuid,
        CONSTRAINT "PK_notification_queue_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_notification_queue_event_recipient_channel_type"
      ON "notification_queue" ("event_id", "recipient_user_id", "channel", "type")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_queue_claim"
      ON "notification_queue" ("status", "is_sent", "channel", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_templates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar NOT NULL,
        "name" varchar NOT NULL,
        "type" varchar NOT NULL,
        "channel" varchar NOT NULL,
        "subject" varchar NOT NULL,
        "body_html" text NOT NULL,
        "variables_jsonb" jsonb NOT NULL DEFAULT '[]',
        "is_active" boolean NOT NULL DEFAULT true,
        "description" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        "created_by" uuid,
        "updated_by" uuid,
        "deleted_by" uuid,
        CONSTRAINT "PK_notification_templates_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_notification_templates_code"
      ON "notification_templates" ("code")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_templates_type_channel_active"
      ON "notification_templates" ("type", "channel", "is_active")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_notification_templates_type_channel_active"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_notification_templates_code"');
    await queryRunner.query('DROP TABLE IF EXISTS "notification_templates"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_notification_queue_claim"');
    await queryRunner.query('DROP INDEX IF EXISTS "UQ_notification_queue_event_recipient_channel_type"');
    await queryRunner.query('DROP TABLE IF EXISTS "notification_queue"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_event_queue_type_status"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_event_queue_claim"');
    await queryRunner.query('DROP TABLE IF EXISTS "event_queue"');
  }
}
