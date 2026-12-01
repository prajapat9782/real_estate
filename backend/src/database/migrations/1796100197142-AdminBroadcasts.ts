import { MigrationInterface, QueryRunner } from "typeorm";

export class AdminBroadcasts1796100197142 implements MigrationInterface {
    name = 'AdminBroadcasts1796100197142'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "admin_broadcasts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "sentBy" uuid NOT NULL, "audience" character varying(10) NOT NULL, "groups" text array NOT NULL DEFAULT '{}', "title" character varying(120) NOT NULL DEFAULT '', "body" character varying(400) NOT NULL DEFAULT '', "imageUrl" character varying(500), "priority" character varying(10) NOT NULL, "route" character varying(200), "users" integer NOT NULL, "devices" integer NOT NULL, "sent" integer NOT NULL, "failed" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f16f09752d4eb02c7164f7f4a3c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_fb918cd2495efadee8d84dc6c7" ON "admin_broadcasts" ("createdAt") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_fb918cd2495efadee8d84dc6c7"`);
        await queryRunner.query(`DROP TABLE "admin_broadcasts"`);
    }

}
