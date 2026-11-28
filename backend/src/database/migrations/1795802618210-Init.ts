import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1795802618210 implements MigrationInterface {
    name = 'Init1795802618210'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
        await queryRunner.query(`CREATE TYPE "public"."users_roles_enum" AS ENUM('buyer', 'owner', 'broker', 'pg_owner', 'builder', 'support', 'admin')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone" character varying(15) NOT NULL, "name" character varying(100), "email" character varying(150), "roles" "public"."users_roles_enum" array NOT NULL DEFAULT '{buyer}', "isSellerVerified" boolean NOT NULL DEFAULT false, "isBlocked" boolean NOT NULL DEFAULT false, "phoneVerifiedAt" TIMESTAMP WITH TIME ZONE, "lastLoginAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "property_images" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" uuid NOT NULL, "key" character varying(300) NOT NULL, "thumbKey" character varying(300) NOT NULL, "sortOrder" smallint NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_317c3774ee70c26d70c4f80e200" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7a07b6b7f9418bf1d516010669" ON "property_images" ("propertyId") `);
        await queryRunner.query(`CREATE TYPE "public"."properties_postedas_enum" AS ENUM('buyer', 'owner', 'broker', 'pg_owner', 'builder', 'support', 'admin')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_status_enum" AS ENUM('pending', 'active', 'rejected', 'paused', 'rented', 'sold')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_listingtype_enum" AS ENUM('rent', 'sale')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_category_enum" AS ENUM('flat', 'house', 'room', 'pg', 'hostel', 'plot', 'commercial')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_priceunit_enum" AS ENUM('per_month', 'per_bed_month', 'total')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_furnishing_enum" AS ENUM('unfurnished', 'semi', 'fully')`);
        await queryRunner.query(`CREATE TYPE "public"."properties_genderpreference_enum" AS ENUM('any', 'male', 'female')`);
        await queryRunner.query(`CREATE TABLE "properties" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "listingNo" SERIAL NOT NULL, "ownerId" uuid NOT NULL, "postedAs" "public"."properties_postedas_enum" NOT NULL, "status" "public"."properties_status_enum" NOT NULL DEFAULT 'pending', "rejectionReason" character varying(300), "approvedAt" TIMESTAMP WITH TIME ZONE, "listingType" "public"."properties_listingtype_enum" NOT NULL, "category" "public"."properties_category_enum" NOT NULL, "title" character varying(150) NOT NULL, "description" text, "city" character varying(60) NOT NULL, "locality" character varying(100) NOT NULL, "address" character varying(300), "location" geography(Point,4326) NOT NULL, "nearbyLandmarks" text array NOT NULL DEFAULT '{}', "price" bigint NOT NULL, "priceUnit" "public"."properties_priceunit_enum" NOT NULL, "deposit" bigint NOT NULL DEFAULT '0', "brokerage" bigint NOT NULL DEFAULT '0', "priceNegotiable" boolean NOT NULL DEFAULT false, "bhk" smallint, "bathrooms" smallint, "areaSqft" integer, "floor" smallint, "totalFloors" smallint, "furnishing" "public"."properties_furnishing_enum", "amenities" text array NOT NULL DEFAULT '{}', "availableFrom" date, "genderPreference" "public"."properties_genderpreference_enum" NOT NULL DEFAULT 'any', "foodIncluded" boolean NOT NULL DEFAULT false, "sharing" smallint, "totalBeds" smallint, "gateClosingTime" character varying(10), "lockInMonths" smallint, "noticePeriodDays" smallint, "reraNumber" character varying(60), "viewsCount" integer NOT NULL DEFAULT '0', "savesCount" integer NOT NULL DEFAULT '0', "enquiriesCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_43889b457da250d10b5be973dce" UNIQUE ("listingNo"), CONSTRAINT "PK_2d83bfa0b9fcd45dee1785af44d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_47b8bfd9c3165b8a53cd0c58df" ON "properties" ("ownerId") `);
        await queryRunner.query(`CREATE INDEX "IDX_f90c3214044df8bbf79a0ff222" ON "properties" USING GiST ("location") `);
        await queryRunner.query(`CREATE INDEX "IDX_0a9b60dbc52a74691a5e13fb6c" ON "properties" ("status", "price") `);
        await queryRunner.query(`CREATE INDEX "IDX_9a59e779a0c1ec27a82fbc3175" ON "properties" ("status", "city", "listingType") `);
        await queryRunner.query(`CREATE TABLE "saved_properties" ("userId" uuid NOT NULL, "propertyId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5e65004c205bb2d9db671b4ef39" PRIMARY KEY ("userId", "propertyId"))`);
        await queryRunner.query(`CREATE TYPE "public"."device_tokens_platform_enum" AS ENUM('android', 'ios', 'web')`);
        await queryRunner.query(`CREATE TABLE "device_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "token" character varying(500) NOT NULL, "platform" "public"."device_tokens_platform_enum" NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_977e24c520c49436d08e5eeea8a" UNIQUE ("token"), CONSTRAINT "PK_84700be257607cfb1f9dc2e52c3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_511957e3e8443429dc3fb00120" ON "device_tokens" ("userId") `);
        await queryRunner.query(`CREATE TYPE "public"."enquiries_channel_enum" AS ENUM('call', 'whatsapp', 'form')`);
        await queryRunner.query(`CREATE TYPE "public"."enquiries_status_enum" AS ENUM('new', 'contacted', 'visit_scheduled', 'closed')`);
        await queryRunner.query(`CREATE TABLE "enquiries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" uuid NOT NULL, "userId" uuid NOT NULL, "channel" "public"."enquiries_channel_enum" NOT NULL, "message" character varying(500), "status" "public"."enquiries_status_enum" NOT NULL DEFAULT 'new', "supportNotes" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1516c8a887df94dc119a1db749e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_798ff116a11aad1c03033d8c88" ON "enquiries" ("propertyId") `);
        await queryRunner.query(`CREATE INDEX "IDX_da9965e9f7ff3c5442fbc6d749" ON "enquiries" ("status", "createdAt") `);
        await queryRunner.query(`CREATE TABLE "refresh_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "tokenHash" character varying(64) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "userAgent" character varying(255), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens" ("userId") `);
        await queryRunner.query(`CREATE TABLE "otp_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone" character varying(15) NOT NULL, "codeHash" character varying(64) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "consumedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_265771409bf4605d16150e2d045" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_97f2fe3793a59e35fb9dcce2a5" ON "otp_requests" ("phone", "createdAt") `);
        await queryRunner.query(`CREATE TABLE "property_views" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" uuid NOT NULL, "viewerKey" character varying(80) NOT NULL, "viewDate" date NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_ea1654c75847ef2003da574e77a" UNIQUE ("propertyId", "viewerKey", "viewDate"), CONSTRAINT "PK_af59c050eb84bbf1700199d5f1a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "property_images" ADD CONSTRAINT "FK_7a07b6b7f9418bf1d5160106694" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "properties" ADD CONSTRAINT "FK_47b8bfd9c3165b8a53cd0c58df0" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "saved_properties" ADD CONSTRAINT "FK_001f67aab6d64d4b08ecb7b2bdf" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "saved_properties" ADD CONSTRAINT "FK_bc0fde5fa627d3eb2c562e7826e" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "device_tokens" ADD CONSTRAINT "FK_511957e3e8443429dc3fb00120c" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enquiries" ADD CONSTRAINT "FK_798ff116a11aad1c03033d8c889" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enquiries" ADD CONSTRAINT "FK_75c7ed461ab43658772e0819ebc" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "property_views" ADD CONSTRAINT "FK_a742773b506c4afd27382cf7adb" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "property_views" DROP CONSTRAINT "FK_a742773b506c4afd27382cf7adb"`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"`);
        await queryRunner.query(`ALTER TABLE "enquiries" DROP CONSTRAINT "FK_75c7ed461ab43658772e0819ebc"`);
        await queryRunner.query(`ALTER TABLE "enquiries" DROP CONSTRAINT "FK_798ff116a11aad1c03033d8c889"`);
        await queryRunner.query(`ALTER TABLE "device_tokens" DROP CONSTRAINT "FK_511957e3e8443429dc3fb00120c"`);
        await queryRunner.query(`ALTER TABLE "saved_properties" DROP CONSTRAINT "FK_bc0fde5fa627d3eb2c562e7826e"`);
        await queryRunner.query(`ALTER TABLE "saved_properties" DROP CONSTRAINT "FK_001f67aab6d64d4b08ecb7b2bdf"`);
        await queryRunner.query(`ALTER TABLE "properties" DROP CONSTRAINT "FK_47b8bfd9c3165b8a53cd0c58df0"`);
        await queryRunner.query(`ALTER TABLE "property_images" DROP CONSTRAINT "FK_7a07b6b7f9418bf1d5160106694"`);
        await queryRunner.query(`DROP TABLE "property_views"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_97f2fe3793a59e35fb9dcce2a5"`);
        await queryRunner.query(`DROP TABLE "otp_requests"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"`);
        await queryRunner.query(`DROP TABLE "refresh_tokens"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_da9965e9f7ff3c5442fbc6d749"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_798ff116a11aad1c03033d8c88"`);
        await queryRunner.query(`DROP TABLE "enquiries"`);
        await queryRunner.query(`DROP TYPE "public"."enquiries_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."enquiries_channel_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_511957e3e8443429dc3fb00120"`);
        await queryRunner.query(`DROP TABLE "device_tokens"`);
        await queryRunner.query(`DROP TYPE "public"."device_tokens_platform_enum"`);
        await queryRunner.query(`DROP TABLE "saved_properties"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_9a59e779a0c1ec27a82fbc3175"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0a9b60dbc52a74691a5e13fb6c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f90c3214044df8bbf79a0ff222"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_47b8bfd9c3165b8a53cd0c58df"`);
        await queryRunner.query(`DROP TABLE "properties"`);
        await queryRunner.query(`DROP TYPE "public"."properties_genderpreference_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_furnishing_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_priceunit_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_category_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_listingtype_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."properties_postedas_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7a07b6b7f9418bf1d516010669"`);
        await queryRunner.query(`DROP TABLE "property_images"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_roles_enum"`);
    }

}
