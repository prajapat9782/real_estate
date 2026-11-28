import { MigrationInterface, QueryRunner } from "typeorm";

export class AppNotifications1795854423384 implements MigrationInterface {
    name = 'AppNotifications1795854423384'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "app_notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "type" character varying(40) NOT NULL, "title" character varying(120) NOT NULL, "body" character varying(400) NOT NULL, "data" jsonb NOT NULL DEFAULT '{}', "readAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4ff08fe3c2ebf2593490403bbe0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_217929de16e1dcdea849fc567e" ON "app_notifications" ("userId", "createdAt") `);
        await queryRunner.query(`ALTER TABLE "app_notifications" ADD CONSTRAINT "FK_905763ebe581ee8c69455b46295" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "app_notifications" DROP CONSTRAINT "FK_905763ebe581ee8c69455b46295"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_217929de16e1dcdea849fc567e"`);
        await queryRunner.query(`DROP TABLE "app_notifications"`);
    }

}
