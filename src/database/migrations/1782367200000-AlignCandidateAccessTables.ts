import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignCandidateAccessTables1782367200000
  implements MigrationInterface
{
  name = 'AlignCandidateAccessTables1782367200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD COLUMN IF NOT EXISTS "board_id" uuid,
      ADD COLUMN IF NOT EXISTS "assigned_at" timestamptz,
      ADD COLUMN IF NOT EXISTS "assigned_by" uuid
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'jp_candidates'
            AND column_name = 'board_ids'
        ) THEN
          UPDATE "jp_candidate_assignments" assignment
          SET
            "board_id" = COALESCE(
              assignment."board_id",
              NULLIF(candidate."board_ids"->>0, '')::uuid
            ),
            "assigned_at" = COALESCE(assignment."assigned_at", assignment."created_at", now()),
            "assigned_by" = COALESCE(assignment."assigned_by", assignment."created_by")
          FROM "jp_candidates" candidate
          WHERE candidate."id" = assignment."candidate_id";
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM "jp_candidate_assignments"
          WHERE "board_id" IS NULL
        ) THEN
          RAISE EXCEPTION 'Cannot migrate jp_candidate_assignments: board_id could not be derived for one or more rows';
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ALTER COLUMN "board_id" SET NOT NULL,
      ALTER COLUMN "assigned_at" SET NOT NULL,
      ALTER COLUMN "assigned_at" SET DEFAULT now()
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'FK_jp_candidate_assignments_assigned_by'
        ) THEN
          ALTER TABLE "jp_candidate_assignments"
          ADD CONSTRAINT "FK_jp_candidate_assignments_assigned_by"
          FOREIGN KEY ("assigned_by") REFERENCES "users"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = 'jp_boards'
        ) AND NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'FK_jp_candidate_assignments_board_id'
        ) THEN
          ALTER TABLE "jp_candidate_assignments"
          ADD CONSTRAINT "FK_jp_candidate_assignments_board_id"
          FOREIGN KEY ("board_id") REFERENCES "jp_boards"("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_assignments_id",
      DROP CONSTRAINT IF EXISTS "UQ_jp_candidate_assignments_candidate_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD CONSTRAINT "PK_jp_candidate_assignments_candidate_user"
      PRIMARY KEY ("candidate_id", "user_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP COLUMN IF EXISTS "id",
      DROP COLUMN IF EXISTS "created_at",
      DROP COLUMN IF EXISTS "updated_at",
      DROP COLUMN IF EXISTS "created_by",
      DROP COLUMN IF EXISTS "updated_by"
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_assignments_board_id"
      ON "jp_candidate_assignments" ("board_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      ADD COLUMN IF NOT EXISTS "granted_at" timestamptz,
      ADD COLUMN IF NOT EXISTS "granted_by" uuid
    `);

    await queryRunner.query(`
      UPDATE "jp_candidate_secure_access"
      SET
        "granted_at" = COALESCE("granted_at", "created_at", now()),
        "granted_by" = COALESCE("granted_by", "created_by")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      ALTER COLUMN "granted_at" SET NOT NULL,
      ALTER COLUMN "granted_at" SET DEFAULT now()
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'FK_jp_candidate_secure_access_granted_by'
        ) THEN
          ALTER TABLE "jp_candidate_secure_access"
          ADD CONSTRAINT "FK_jp_candidate_secure_access_granted_by"
          FOREIGN KEY ("granted_by") REFERENCES "users"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_secure_access_id",
      DROP CONSTRAINT IF EXISTS "UQ_jp_candidate_secure_access_candidate_user"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      ADD CONSTRAINT "PK_jp_candidate_secure_access_candidate_user"
      PRIMARY KEY ("candidate_id", "user_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      DROP COLUMN IF EXISTS "id",
      DROP COLUMN IF EXISTS "created_at",
      DROP COLUMN IF EXISTS "updated_at",
      DROP COLUMN IF EXISTS "created_by",
      DROP COLUMN IF EXISTS "updated_by"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      DROP COLUMN IF EXISTS "board_ids"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "jp_candidates"
      ADD COLUMN IF NOT EXISTS "board_ids" jsonb
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid(),
      ADD COLUMN IF NOT EXISTS "created_at" timestamptz DEFAULT now(),
      ADD COLUMN IF NOT EXISTS "updated_at" timestamptz DEFAULT now(),
      ADD COLUMN IF NOT EXISTS "created_by" uuid,
      ADD COLUMN IF NOT EXISTS "updated_by" uuid
    `);

    await queryRunner.query(`
      UPDATE "jp_candidate_secure_access"
      SET
        "id" = COALESCE("id", gen_random_uuid()),
        "created_at" = COALESCE("created_at", "granted_at", now()),
        "updated_at" = COALESCE("updated_at", "granted_at", now()),
        "created_by" = COALESCE("created_by", "granted_by"),
        "updated_by" = COALESCE("updated_by", "granted_by")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_secure_access_candidate_user",
      DROP CONSTRAINT IF EXISTS "FK_jp_candidate_secure_access_granted_by"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      ADD CONSTRAINT "PK_jp_candidate_secure_access_id" PRIMARY KEY ("id"),
      ADD CONSTRAINT "UQ_jp_candidate_secure_access_candidate_user"
      UNIQUE ("candidate_id", "user_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_secure_access"
      DROP COLUMN IF EXISTS "granted_at",
      DROP COLUMN IF EXISTS "granted_by"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid(),
      ADD COLUMN IF NOT EXISTS "created_at" timestamptz DEFAULT now(),
      ADD COLUMN IF NOT EXISTS "updated_at" timestamptz DEFAULT now(),
      ADD COLUMN IF NOT EXISTS "created_by" uuid,
      ADD COLUMN IF NOT EXISTS "updated_by" uuid
    `);

    await queryRunner.query(`
      UPDATE "jp_candidate_assignments"
      SET
        "id" = COALESCE("id", gen_random_uuid()),
        "created_at" = COALESCE("created_at", "assigned_at", now()),
        "updated_at" = COALESCE("updated_at", "assigned_at", now()),
        "created_by" = COALESCE("created_by", "assigned_by"),
        "updated_by" = COALESCE("updated_by", "assigned_by")
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_jp_candidate_assignments_board_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP CONSTRAINT IF EXISTS "PK_jp_candidate_assignments_candidate_user",
      DROP CONSTRAINT IF EXISTS "FK_jp_candidate_assignments_board_id",
      DROP CONSTRAINT IF EXISTS "FK_jp_candidate_assignments_assigned_by"
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      ADD CONSTRAINT "PK_jp_candidate_assignments_id" PRIMARY KEY ("id"),
      ADD CONSTRAINT "UQ_jp_candidate_assignments_candidate_user"
      UNIQUE ("candidate_id", "user_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "jp_candidate_assignments"
      DROP COLUMN IF EXISTS "board_id",
      DROP COLUMN IF EXISTS "assigned_at",
      DROP COLUMN IF EXISTS "assigned_by"
    `);
  }
}
