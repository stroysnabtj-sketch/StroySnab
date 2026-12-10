import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDb, type DbTransaction } from "@/db";

async function withFixture(test: (tx: DbTransaction) => Promise<void>) {
  const rollback = new Error("Rollback record protection fixture");
  const db = await getDb();
  await expect(
    db.transaction(async (tx) => {
      await test(tx);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
}

async function rejectWrite(tx: DbTransaction, statement: ReturnType<typeof sql>) {
  await expect(tx.transaction((savepoint) => savepoint.execute(statement))).rejects.toMatchObject({
    cause: { code: "55000" },
  });
}

async function createOrder(tx: DbTransaction, id: string) {
  await tx.execute(sql`
    INSERT INTO orders (id, order_number, customer_name, customer_phone, delivery_address)
    VALUES (${id}, ${id}, 'Protection test', '+992900000001', 'Fixture address')
  `);
}

it("keeps the audit and payment ledger append-only while preserving actor FK cleanup", async () => {
  await withFixture(async (tx) => {
    const actor = randomUUID();
    const order = randomUUID();
    const audit = randomUUID();
    const payment = randomUUID();
    await createOrder(tx, order);
    await tx.execute(sql`INSERT INTO users (id, password_hash) VALUES (${actor}, 'fixture')`);
    await tx.execute(sql`
      INSERT INTO audit_log (id, actor_user_id, action, entity)
      VALUES (${audit}, ${actor}, 'fixture.insert', 'orders')
    `);
    await tx.execute(sql`
      INSERT INTO order_payments (id, order_id, kind, amount_dirams, reason, actor_id, idempotency_key)
      VALUES (${payment}, ${order}, 'PAYMENT', 100, 'Fixture receipt', ${actor}, ${randomUUID()})
    `);
    await rejectWrite(tx, sql`UPDATE audit_log SET action = 'edited' WHERE id = ${audit}`);
    await rejectWrite(tx, sql`UPDATE audit_log SET actor_user_id = NULL WHERE id = ${audit}`);
    await rejectWrite(tx, sql`DELETE FROM audit_log WHERE id = ${audit}`);
    await rejectWrite(tx, sql`TRUNCATE audit_log`);
    await rejectWrite(tx, sql`UPDATE order_payments SET amount_dirams = 200 WHERE id = ${payment}`);
    await rejectWrite(tx, sql`UPDATE order_payments SET actor_id = NULL WHERE id = ${payment}`);
    await rejectWrite(tx, sql`DELETE FROM order_payments WHERE id = ${payment}`);
    await rejectWrite(tx, sql`TRUNCATE order_payments`);
    await rejectWrite(tx, sql`DELETE FROM orders WHERE id = ${order}`);
    await tx.execute(sql`DELETE FROM users WHERE id = ${actor}`);
    expect(
      (await tx.execute(sql`SELECT action, actor_user_id FROM audit_log WHERE id = ${audit}`)).rows,
    ).toEqual([{ action: "fixture.insert", actor_user_id: null }]);
    expect(
      (await tx.execute(sql`SELECT amount_dirams, actor_id FROM order_payments WHERE id = ${payment}`)).rows,
    ).toEqual([{ amount_dirams: "100", actor_id: null }]);
  });
});

it("protects order line snapshots and permits fulfillment and parent-order cleanup", async () => {
  await withFixture(async (tx) => {
    const order = randomUUID();
    const item = randomUUID();
    const product = randomUUID();
    await createOrder(tx, order);
    await tx.execute(sql`
      INSERT INTO products (id, sku, slug, name_ru, category_id, unit)
      SELECT ${product}, ${product}, ${product}, 'Fixture product', id, 'шт.'
      FROM categories LIMIT 1
    `);
    await tx.execute(sql`
      INSERT INTO order_items (id, order_id, product_id, product_name, sku, qty, price_dirams, subtotal_dirams)
      VALUES (${item}, ${order}, ${product}, 'Stored name', 'Fixture SKU', 1, 100, 100)
    `);
    await rejectWrite(tx, sql`UPDATE order_items SET product_name = 'changed' WHERE id = ${item}`);
    await rejectWrite(tx, sql`UPDATE order_items SET product_id = NULL WHERE id = ${item}`);
    await rejectWrite(tx, sql`UPDATE order_items SET qty = 2, shop_status = 'ACCEPTED' WHERE id = ${item}`);
    await rejectWrite(tx, sql`DELETE FROM order_items WHERE id = ${item}`);
    await rejectWrite(tx, sql`TRUNCATE order_items CASCADE`);
    await tx.execute(sql`
      UPDATE order_items SET shop_status = 'HANDED_OVER', shop_updated_at = '2030-01-01T00:00Z'
      WHERE id = ${item}
    `);
    await tx.execute(sql`DELETE FROM products WHERE id = ${product}`);
    expect(
      (await tx.execute(sql`SELECT product_id, product_name, shop_status FROM order_items WHERE id = ${item}`)).rows,
    ).toEqual([{ product_id: null, product_name: "Stored name", shop_status: "HANDED_OVER" }]);
    await tx.execute(sql`DELETE FROM orders WHERE id = ${order}`);
    expect((await tx.execute(sql`SELECT id FROM order_items WHERE id = ${item}`)).rows).toEqual([]);
  });
});
