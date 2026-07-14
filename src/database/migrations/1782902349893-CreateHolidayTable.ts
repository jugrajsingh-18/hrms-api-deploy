import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateHolidayTable1782902349893 implements MigrationInterface {
    name = 'CreateHolidayTable1782902349893'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "holidays" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "holiday_date" date NOT NULL, "year" integer NOT NULL, "is_optional" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "is_calendar_synced" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "created_by" uuid, "updated_by" uuid, "deleted_by" uuid, CONSTRAINT "PK_3646bdd4c3817d954d830881dfe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_UNIQUE_HOLIDAY_NAME_YEAR" ON "holidays" ("name", "year") WHERE "deleted_at" IS NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_UNIQUE_HOLIDAY_NAME_YEAR"`);
        await queryRunner.query(`DROP TABLE "holidays"`);
    }

}
