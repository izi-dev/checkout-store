import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Orders with several products (cart): the product and quantity move from "transactions"
 * to "transaction_items". Existing orders are copied as a single line, so no history is lost.
 */
export class TransactionItems1797700000000 implements MigrationInterface {
  name = 'TransactionItems1797700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "transaction_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "transaction_id" uuid NOT NULL, "product_id" uuid NOT NULL, "product_name" character varying(120) NOT NULL, "quantity" integer NOT NULL, "unit_price_in_cents" bigint NOT NULL, "amount_in_cents" bigint NOT NULL, CONSTRAINT "CHK_transaction_items_quantity_positive" CHECK ("quantity" > 0), CONSTRAINT "PK_ff5a487ad820dccafd53bebf578" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_transaction_items_product_id" ON "transaction_items" ("product_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_transaction_items_product" ON "transaction_items" ("transaction_id", "product_id")`,
    );
    await queryRunner.query(
      `INSERT INTO "transaction_items" ("transaction_id", "product_id", "product_name", "quantity", "unit_price_in_cents", "amount_in_cents")
       SELECT t."id", t."product_id", p."name", t."quantity", t."product_amount_in_cents" / t."quantity", t."product_amount_in_cents"
       FROM "transactions" t JOIN "products" p ON p."id" = t."product_id"`,
    );
    await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_8d5b2e87f2129081ebacc894f8f"`);
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "CHK_transactions_quantity_positive"`,
    );
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "product_id"`);
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "quantity"`);
    await queryRunner.query(
      `ALTER TABLE "transaction_items" ADD CONSTRAINT "FK_5926425896b30c0d681fe879af0" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "transaction_items" ADD CONSTRAINT "FK_027964fc28560d4d68a0de5ce30" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  /** Back to one product per order: keeps the first line of each order. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" ADD "product_id" uuid`);
    await queryRunner.query(`ALTER TABLE "transactions" ADD "quantity" integer`);
    await queryRunner.query(
      `UPDATE "transactions" t SET "product_id" = i."product_id", "quantity" = i."quantity"
       FROM (SELECT DISTINCT ON ("transaction_id") * FROM "transaction_items" ORDER BY "transaction_id", "product_name") i
       WHERE i."transaction_id" = t."id"`,
    );
    await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "product_id" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "quantity" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "CHK_transactions_quantity_positive" CHECK ("quantity" > 0)`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "FK_8d5b2e87f2129081ebacc894f8f" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(`DROP TABLE "transaction_items"`);
  }
}
