import { MigrationInterface, QueryRunner } from "typeorm";

export class AreaDemand1796056796528 implements MigrationInterface {
    name = 'AreaDemand1796056796528'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "seller_areas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "city" character varying(60) NOT NULL, "locality" character varying(100) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a0bba6b8f4349d512114ff64340" UNIQUE ("userId", "city", "locality"), CONSTRAINT "PK_0098d645a5a4fd2ee50d1135a32" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_e4661eb473df8a179b7e4d1a6c" ON "seller_areas" ("userId") `);
        await queryRunner.query(`CREATE INDEX "IDX_1f83abbac1b2dc7f454664bdbc" ON "seller_areas" ("city") `);
        await queryRunner.query(`CREATE TABLE "demand_notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "demandKey" character varying(200) NOT NULL, "people" integer NOT NULL, "sentBy" character varying(10) NOT NULL, "sentAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e5f3552157169ee80e192b34365" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_6ac77ca02b49825ea8087b20ce" ON "demand_notifications" ("demandKey") `);
        await queryRunner.query(`CREATE INDEX "IDX_2e37415f376231e44921394299" ON "demand_notifications" ("userId", "sentAt") `);
        await queryRunner.query(`ALTER TABLE "search_logs" ADD "parsed" jsonb NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "seller_areas" ADD CONSTRAINT "FK_e4661eb473df8a179b7e4d1a6cb" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "demand_notifications" ADD CONSTRAINT "FK_68dd797fcac490558051c42a5bc" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "demand_notifications" DROP CONSTRAINT "FK_68dd797fcac490558051c42a5bc"`);
        await queryRunner.query(`ALTER TABLE "seller_areas" DROP CONSTRAINT "FK_e4661eb473df8a179b7e4d1a6cb"`);
        await queryRunner.query(`ALTER TABLE "search_logs" DROP COLUMN "parsed"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_2e37415f376231e44921394299"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_6ac77ca02b49825ea8087b20ce"`);
        await queryRunner.query(`DROP TABLE "demand_notifications"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_1f83abbac1b2dc7f454664bdbc"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e4661eb473df8a179b7e4d1a6c"`);
        await queryRunner.query(`DROP TABLE "seller_areas"`);
    }

}
