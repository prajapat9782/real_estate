import { MigrationInterface, QueryRunner } from "typeorm";

export class SearchVisitor1796060639118 implements MigrationInterface {
    name = 'SearchVisitor1796060639118'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search_logs" ADD "visitorKey" character varying(40)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "search_logs" DROP COLUMN "visitorKey"`);
    }

}
