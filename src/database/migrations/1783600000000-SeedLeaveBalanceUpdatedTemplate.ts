import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedLeaveBalanceUpdatedTemplate1783600000000
  implements MigrationInterface
{
  name = 'SeedLeaveBalanceUpdatedTemplate1783600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "notification_templates"
        ("code", "name", "type", "channel", "subject", "body_html", "variables_jsonb", "is_active", "description")
      VALUES (
        'LEAVE_BALANCE_UPDATED_IN_APP',
        'Leave Balance Updated (In-App)',
        'LEAVE_BALANCE_UPDATED',
        'IN_APP',
        'Your leave balance has been updated',
        'Your leave balance for {{year}} has been updated. Check your latest balance in the leave section.',
        '["year"]',
        true,
        'In-app notification sent to employees after a yearly leave balance allocation run.'
      )
      ON CONFLICT DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "notification_templates"
      WHERE "code" = 'LEAVE_BALANCE_UPDATED_IN_APP'
    `);
  }
}
