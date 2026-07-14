import { MigrationInterface, QueryRunner } from 'typeorm';

export class HardenUserSessions1781510400001 implements MigrationInterface {
  name = 'HardenUserSessions1781510400001';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Existing sessions contain bearer credentials and cannot be migrated safely.
    await queryRunner.query('DELETE FROM "user_sessions"');
    await queryRunner.query(
      'ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "access_token"',
    );
    await queryRunner.query(
      'ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "refresh_token"',
    );
    await queryRunner.query(
      'ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "refresh_token_hash" varchar(64)',
    );
    await queryRunner.query(
      'ALTER TABLE "user_sessions" ALTER COLUMN "refresh_token_hash" SET NOT NULL',
    );
  }

  async down(): Promise<void> {
    throw new Error(
      'HardenUserSessions cannot be reverted because plaintext token storage must not be restored',
    );
  }
}
