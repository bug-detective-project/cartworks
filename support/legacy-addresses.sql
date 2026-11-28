-- A CartWorks database as it was before the address was split: the schema of the first migration
-- (server/src/migrations/1764200000000-Init.ts of main, statement by statement), that migration
-- recorded as applied, the accounts of the sample shop (password: cartworks-demo) and their saved
-- addresses, each on one line of text. Gate 2 of the ticket about the split loads this file, runs
-- `npm run db:migrate` of the code under test and reads the addresses back.
-- Generated; a test of this folder checks the schema against main.

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

CREATE TABLE "users" ("id" SERIAL NOT NULL, "email" text NOT NULL, "name" text NOT NULL, "phone" text, "password_hash" text NOT NULL, "role" text NOT NULL, "joined_on" date NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"));
CREATE TABLE "addresses" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "label" text NOT NULL, "line" text NOT NULL, "is_default" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_745d8f43d3af10ab8247465e450" PRIMARY KEY ("id"));
CREATE INDEX "IDX_16aac8a9f6f9c1dd6bcb75ec02" ON "addresses" ("user_id");
CREATE TABLE "categories" ("id" SERIAL NOT NULL, "name" text NOT NULL, "slug" text NOT NULL, "position" integer NOT NULL, CONSTRAINT "UQ_420d9f679d41281f282f5bc7d09" UNIQUE ("slug"), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"));
CREATE TABLE "coupons" ("id" SERIAL NOT NULL, "code" text NOT NULL, "kind" text NOT NULL, "value" integer NOT NULL, "min_order_cents" integer NOT NULL DEFAULT '0', "valid_until" date, "one_per_customer" boolean NOT NULL DEFAULT false, "active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_e025109230e82925843f2a14c48" UNIQUE ("code"), CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"));
CREATE TABLE "order_items" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "product_id" integer NOT NULL, "name" text NOT NULL, "color" text, "image" text NOT NULL, "unit_price_cents" integer NOT NULL, "quantity" integer NOT NULL, "discount_cents" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"));
CREATE INDEX "IDX_145532db85752b29c57d2b7b1f" ON "order_items" ("order_id");
CREATE TABLE "return_items" ("id" SERIAL NOT NULL, "return_request_id" integer NOT NULL, "order_item_id" integer NOT NULL, "quantity" integer NOT NULL, CONSTRAINT "PK_6e6c1db00d31ab59c1bc22f6cb9" PRIMARY KEY ("id"));
CREATE INDEX "IDX_f94d86e7bffa6494f57d9263a4" ON "return_items" ("return_request_id");
CREATE TABLE "return_requests" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "status" text NOT NULL, "reason" text NOT NULL, "refund_cents" integer NOT NULL, "requested_on" date NOT NULL, "decided_on" date, CONSTRAINT "PK_38714de8942bd9bc3a450a06889" PRIMARY KEY ("id"));
CREATE INDEX "IDX_c7f39dfc32be2b7be25c139ba0" ON "return_requests" ("order_id");
CREATE TABLE "orders" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "status" text NOT NULL, "subtotal_cents" integer NOT NULL, "discount_cents" integer NOT NULL, "coupon_code" text, "shipping_cents" integer NOT NULL, "tax_cents" integer NOT NULL, "total_cents" integer NOT NULL, "payment_plan" text NOT NULL, "ship_name" text NOT NULL, "ship_street" text NOT NULL, "ship_unit" text, "ship_city" text NOT NULL, "ship_state" text NOT NULL, "ship_zip" text NOT NULL, "placed_on" date NOT NULL, "delivered_on" date, CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"));
CREATE INDEX "IDX_a922b820eeef29ac1c6800e826" ON "orders" ("user_id");
CREATE TABLE "installments" ("id" SERIAL NOT NULL, "order_id" integer NOT NULL, "sequence" integer NOT NULL, "due_on" date NOT NULL, "amount_cents" integer NOT NULL, "paid_on" date, CONSTRAINT "PK_c74e44aa06bdebef2af0a93da1b" PRIMARY KEY ("id"));
CREATE INDEX "IDX_9fea0257163605de92ee13d592" ON "installments" ("order_id");
CREATE TABLE "products" ("id" SERIAL NOT NULL, "slug" text NOT NULL, "name" text NOT NULL, "description" text NOT NULL, "price_cents" integer NOT NULL, "compare_at_cents" integer, "stock" integer NOT NULL, "category_id" integer NOT NULL, "colors" text array NOT NULL, "images" text array NOT NULL, "badge" text, "active" boolean NOT NULL DEFAULT true, "position" integer NOT NULL, CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"));
CREATE INDEX "IDX_9a5f6868c96e0069e699f33e12" ON "products" ("category_id");
CREATE TABLE "reviews" ("id" SERIAL NOT NULL, "product_id" integer NOT NULL, "user_id" integer NOT NULL, "rating" integer NOT NULL, "title" text NOT NULL, "body" text NOT NULL, "verified_buyer" boolean NOT NULL DEFAULT false, "posted_on" date NOT NULL, CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"));
CREATE INDEX "IDX_9482e9567d8dcc2bc615981ef4" ON "reviews" ("product_id");
ALTER TABLE "addresses" ADD CONSTRAINT "FK_16aac8a9f6f9c1dd6bcb75ec023" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "return_items" ADD CONSTRAINT "FK_f94d86e7bffa6494f57d9263a4a" FOREIGN KEY ("return_request_id") REFERENCES "return_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "return_items" ADD CONSTRAINT "FK_c57d201363c110de07d1fd32027" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "return_requests" ADD CONSTRAINT "FK_c7f39dfc32be2b7be25c139ba04" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "orders" ADD CONSTRAINT "FK_a922b820eeef29ac1c6800e826a" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "installments" ADD CONSTRAINT "FK_9fea0257163605de92ee13d592f" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "products" ADD CONSTRAINT "FK_9a5f6868c96e0069e699f33e124" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "reviews" ADD CONSTRAINT "FK_9482e9567d8dcc2bc615981ef44" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "reviews" ADD CONSTRAINT "FK_728447781a30bc3fcfe5c2f1cdf" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE "migrations" ("id" SERIAL NOT NULL, "timestamp" bigint NOT NULL, "name" character varying NOT NULL, CONSTRAINT "PK_8c82d7f526340ab734260ea46be" PRIMARY KEY ("id"));
INSERT INTO "migrations" ("timestamp", "name") VALUES (1764200000000, 'Init1764200000000');

INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('daniel@alderandfinch.example', 'Daniel Reyes', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'owner', '2024-03-04');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('nora@alderandfinch.example', 'Nora Whitfield', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'staff', '2025-01-15');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('maya.thompson@example.com', 'Maya Thompson', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2025-06-22');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('jordan.blake@example.com', 'Jordan Blake', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2026-09-09');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('hannah.lee@example.com', 'Hannah Lee', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2025-11-02');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('marcus.osei@example.com', 'Marcus Osei', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2026-02-18');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('sofia.petrov@example.com', 'Sofia Petrov', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2026-04-30');
INSERT INTO "users" ("email", "name", "password_hash", "role", "joined_on") VALUES ('elena.ruiz@example.com', 'Elena Ruiz', 'scrypt$1ec2198a2da5a24702fc9dff74b07044$a5c24131b2a43634f44ca872da9476f86a394605aabb02b201c53ec5e1428c596c40655c163d423bbde33eaf4f943d2af095b8d57dd35d6a8876fa43f084a858', 'customer', '2026-08-11');

INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'daniel@alderandfinch.example'), 'Home', '88 Lexington Ave, Asheville, NC 28801', true);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'maya.thompson@example.com'), 'Home', '214 Haywood Rd, Apt 3B, Asheville, NC 28806', true);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'maya.thompson@example.com'), 'Work', '45 Patton Ave, Suite 200, Asheville, NC 28801', false);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'jordan.blake@example.com'), 'Home', '502 Merrimon Ave, Asheville, NC 28804', true);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'hannah.lee@example.com'), 'Home', '31 Biltmore Ave, Unit 5, Asheville, NC 28801', false);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'hannah.lee@example.com'), 'Studio', '1200 E. Main St, Durham, NC 27701-4421', true);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'marcus.osei@example.com'), 'Cabin', '  9  Elk Mountain Rd ,  Unit  2 ,  Weaverville ,  NC   28787 ', true);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'marcus.osei@example.com'), 'Shop', ' 140 Tunnel Rd ,  Asheville,  NC 28805', false);
INSERT INTO "addresses" ("user_id", "label", "line", "is_default") VALUES ((SELECT "id" FROM "users" WHERE "email" = 'elena.ruiz@example.com'), 'Home', '76 Main St, Black Mountain, NC 28711', true);
