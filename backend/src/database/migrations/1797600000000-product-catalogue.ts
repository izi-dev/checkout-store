import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Catalogue fields: category, brand, sale price, rating and a normalized search column.
 * Existing rows get defaults; the seeder fills the real values on the next boot (it keeps stock).
 */
export class ProductCatalogue1797600000000 implements MigrationInterface {
  name = 'ProductCatalogue1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" ADD "category" character varying(40) NOT NULL DEFAULT 'audio'`,
    );
    await queryRunner.query(`ALTER TABLE "products" ADD "brand" character varying(60) NOT NULL DEFAULT ''`);
    await queryRunner.query(`ALTER TABLE "products" ADD "compare_at_price_in_cents" integer`);
    await queryRunner.query(`ALTER TABLE "products" ADD "rating" numeric(2,1) NOT NULL DEFAULT '0'`);
    await queryRunner.query(`ALTER TABLE "products" ADD "review_count" integer NOT NULL DEFAULT '0'`);
    await queryRunner.query(`ALTER TABLE "products" ADD "search_text" text NOT NULL DEFAULT ''`);
    await queryRunner.query(`UPDATE "products" SET "search_text" = lower("name" || ' ' || "description")`);
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "UQ_4c9fb58de893725258746385e16" UNIQUE ("name")`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_products_category" ON "products" ("category")`);
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "CHK_products_rating_range" CHECK ("rating" >= 0 AND "rating" <= 5)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" DROP CONSTRAINT "CHK_products_rating_range"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_products_category"`);
    await queryRunner.query(`ALTER TABLE "products" DROP CONSTRAINT "UQ_4c9fb58de893725258746385e16"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "search_text"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "review_count"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "rating"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "compare_at_price_in_cents"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "brand"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "category"`);
  }
}
