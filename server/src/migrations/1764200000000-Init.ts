import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The first tables of the shop. An address is still one line of text here ("214 Haywood Rd, Apt 3B,
 * Asheville, NC 28806"); the next migration splits it.
 */
export class Init1764200000000 implements MigrationInterface {
  name = 'Init1764200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "email" text NOT NULL, "name" text NOT NULL, "phone" text, "password_hash" text NOT NULL, "role" text NOT NULL, "joined_on" date NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "addresses" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "label" text NOT NULL, "line" text NOT NULL, "is_default" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_745d8f43d3af10ab8247465e450" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_16aac8a9f6f9c1dd6bcb75ec02" ON "addresses" ("user_id")`);
    await queryRunner.query(`CREATE TABLE "categories" ("id" SERIAL NOT NULL, "name" text NOT NULL, "slug" text NOT NULL, "position" integer NOT NULL, CONSTRAINT "UQ_420d9f679d41281f282f5bc7d09" UNIQUE ("slug"), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "coupons" ("id" SERIAL NOT NULL, "code" text NOT NULL, "kind" text NOT NULL, "value" integer NOT NULL, "min_order_cents" integer NOT NULL DEFAULT '0', "valid_until" date, "one_per_customer" boolean NOT NULL DEFAULT false, "active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_e025109230e82925843f2a14c48" UNIQUE ("code"), CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "order_items" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "product_id" integer NOT NULL, "name" text NOT NULL, "color" text, "image" text NOT NULL, "unit_price_cents" integer NOT NULL, "quantity" integer NOT NULL, "discount_cents" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_145532db85752b29c57d2b7b1f" ON "order_items" ("order_id")`);
    await queryRunner.query(`CREATE TABLE "return_items" ("id" SERIAL NOT NULL, "return_request_id" integer NOT NULL, "order_item_id" integer NOT NULL, "quantity" integer NOT NULL, CONSTRAINT "PK_6e6c1db00d31ab59c1bc22f6cb9" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_f94d86e7bffa6494f57d9263a4" ON "return_items" ("return_request_id")`);
    await queryRunner.query(`CREATE TABLE "return_requests" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "status" text NOT NULL, "reason" text NOT NULL, "refund_cents" integer NOT NULL, "requested_on" date NOT NULL, "decided_on" date, CONSTRAINT "PK_38714de8942bd9bc3a450a06889" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_c7f39dfc32be2b7be25c139ba0" ON "return_requests" ("order_id")`);
    await queryRunner.query(`CREATE TABLE "orders" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "status" text NOT NULL, "subtotal_cents" integer NOT NULL, "discount_cents" integer NOT NULL, "coupon_code" text, "shipping_cents" integer NOT NULL, "tax_cents" integer NOT NULL, "total_cents" integer NOT NULL, "payment_plan" text NOT NULL, "ship_name" text NOT NULL, "ship_street" text NOT NULL, "ship_unit" text, "ship_city" text NOT NULL, "ship_state" text NOT NULL, "ship_zip" text NOT NULL, "placed_on" date NOT NULL, "delivered_on" date, CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_a922b820eeef29ac1c6800e826" ON "orders" ("user_id")`);
    await queryRunner.query(`CREATE TABLE "installments" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "sequence" integer NOT NULL, "due_on" date NOT NULL, "amount_cents" integer NOT NULL, "paid_on" date, CONSTRAINT "PK_c74e44aa06bdebef2af0a93da1b" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_9fea0257163605de92ee13d592" ON "installments" ("order_id")`);
    await queryRunner.query(`CREATE TABLE "products" ("id" SERIAL NOT NULL, "slug" text NOT NULL, "name" text NOT NULL, "description" text NOT NULL, "price_cents" integer NOT NULL, "compare_at_cents" integer, "stock" integer NOT NULL, "category_id" integer NOT NULL, "colors" text array NOT NULL, "images" text array NOT NULL, "badge" text, "active" boolean NOT NULL DEFAULT true, "position" integer NOT NULL, CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_9a5f6868c96e0069e699f33e12" ON "products" ("category_id")`);
    await queryRunner.query(`CREATE TABLE "reviews" ("id" SERIAL NOT NULL, "product_id" integer NOT NULL, "user_id" integer NOT NULL, "rating" integer NOT NULL, "title" text NOT NULL, "body" text NOT NULL, "verified_buyer" boolean NOT NULL DEFAULT false, "posted_on" date NOT NULL, CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_9482e9567d8dcc2bc615981ef4" ON "reviews" ("product_id")`);
    await queryRunner.query(`ALTER TABLE "addresses" ADD CONSTRAINT "FK_16aac8a9f6f9c1dd6bcb75ec023" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "return_items" ADD CONSTRAINT "FK_f94d86e7bffa6494f57d9263a4a" FOREIGN KEY ("return_request_id") REFERENCES "return_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "return_items" ADD CONSTRAINT "FK_c57d201363c110de07d1fd32027" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "return_requests" ADD CONSTRAINT "FK_c7f39dfc32be2b7be25c139ba04" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_a922b820eeef29ac1c6800e826a" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "installments" ADD CONSTRAINT "FK_9fea0257163605de92ee13d592f" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "products" ADD CONSTRAINT "FK_9a5f6868c96e0069e699f33e124" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_9482e9567d8dcc2bc615981ef44" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "reviews" ADD CONSTRAINT "FK_728447781a30bc3fcfe5c2f1cdf" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "reviews" CASCADE`);
    await queryRunner.query(`DROP TABLE "products" CASCADE`);
    await queryRunner.query(`DROP TABLE "installments" CASCADE`);
    await queryRunner.query(`DROP TABLE "orders" CASCADE`);
    await queryRunner.query(`DROP TABLE "return_requests" CASCADE`);
    await queryRunner.query(`DROP TABLE "return_items" CASCADE`);
    await queryRunner.query(`DROP TABLE "order_items" CASCADE`);
    await queryRunner.query(`DROP TABLE "coupons" CASCADE`);
    await queryRunner.query(`DROP TABLE "categories" CASCADE`);
    await queryRunner.query(`DROP TABLE "addresses" CASCADE`);
    await queryRunner.query(`DROP TABLE "users" CASCADE`);
  }
}
