import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReadStateToNotificationQueue1783550000000
  implements MigrationInterface
{
  name = 'AddReadStateToNotificationQueue1783550000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "notification_queue"
      ADD COLUMN IF NOT EXISTS "is_read" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      ALTER TABLE "notification_queue"
      ADD COLUMN IF NOT EXISTS "read_at" timestamptz
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_queue_in_app_recipient"
      ON "notification_queue" ("recipient_user_id", "channel", "status", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_notification_queue_in_app_recipient"',
    );
    await queryRunner.query(
      'ALTER TABLE "notification_queue" DROP COLUMN IF EXISTS "read_at"',
    );
    await queryRunner.query(
      'ALTER TABLE "notification_queue" DROP COLUMN IF EXISTS "is_read"',
    );
  }
}
