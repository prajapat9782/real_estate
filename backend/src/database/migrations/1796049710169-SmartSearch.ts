import { MigrationInterface, QueryRunner } from "typeorm";
import { CITIES } from "../../meta/cities";
import { DEFAULT_KEYWORDS } from "../../search/default-keywords";

export class SmartSearch1796049710169 implements MigrationInterface {
    name = 'SmartSearch1796049710169'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "search_keywords" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "keyword" character varying(60) NOT NULL, "kind" character varying(20) NOT NULL, "value" character varying(60) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ae40ee06ff0d9aa311fbee3d3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_78d661fb1c7b45f35013ee9e8e" ON "search_keywords" ("keyword") `);
        await queryRunner.query(`CREATE TABLE "search_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "query" character varying(100), "city" character varying(60), "params" jsonb NOT NULL DEFAULT '{}', "resultCount" integer NOT NULL, "relaxed" character varying(30), "userId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a7de6b052b1a608961dc46e843d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_03387e5e075745ccaf0fc72ad7" ON "search_logs" ("createdAt") `);
        await queryRunner.query(`CREATE TABLE "saved_searches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "params" jsonb NOT NULL, "label" character varying(120) NOT NULL, "lastNotifiedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d9a53c71ccc5cf66dcdc5b33dfe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_507a6228007bed5e89b3a29157" ON "saved_searches" ("userId") `);
        await queryRunner.query(`ALTER TABLE "properties" ADD "tags" text array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "properties" ADD "requirements" text array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "properties" ADD "requirementsNote" character varying(300)`);
        await queryRunner.query(`ALTER TABLE "properties" ADD "searchText" text NOT NULL DEFAULT ''`);
        // Spelling-mistake tolerant search on the combined listing text
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
        await queryRunner.query(`CREATE INDEX "IDX_properties_searchText_trgm" ON "properties" USING gin ("searchText" gin_trgm_ops)`);
        const cityNames = CITIES.map((c) => `WHEN '${c.slug}' THEN '${c.name} ${c.nameHi}'`).join(' ');
        await queryRunner.query(`UPDATE "properties" SET "searchText" = left(lower(concat_ws(' ', "title", "description", "locality", "address",
            CASE "city" ${cityNames} ELSE "city" END, "category"::text, array_to_string("nearbyLandmarks", ' '))), 8000)`);
        // Starting dictionary for the search box (admins can add more)
        for (const [keyword, kind, value] of DEFAULT_KEYWORDS) {
            await queryRunner.query(`INSERT INTO "search_keywords" ("keyword", "kind", "value") VALUES ($1, $2, $3) ON CONFLICT ("keyword") DO NOTHING`, [keyword, kind, value]);
        }
        await queryRunner.query(`ALTER TABLE "saved_searches" ADD CONSTRAINT "FK_507a6228007bed5e89b3a291574" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "saved_searches" DROP CONSTRAINT "FK_507a6228007bed5e89b3a291574"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_properties_searchText_trgm"`);
        await queryRunner.query(`ALTER TABLE "properties" DROP COLUMN "searchText"`);
        await queryRunner.query(`ALTER TABLE "properties" DROP COLUMN "requirementsNote"`);
        await queryRunner.query(`ALTER TABLE "properties" DROP COLUMN "requirements"`);
        await queryRunner.query(`ALTER TABLE "properties" DROP COLUMN "tags"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_507a6228007bed5e89b3a29157"`);
        await queryRunner.query(`DROP TABLE "saved_searches"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_03387e5e075745ccaf0fc72ad7"`);
        await queryRunner.query(`DROP TABLE "search_logs"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_78d661fb1c7b45f35013ee9e8e"`);
        await queryRunner.query(`DROP TABLE "search_keywords"`);
    }

}
