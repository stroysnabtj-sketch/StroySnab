import { expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notificationOutbox, orders, users } from "@/db/schema";
import { assignOrderDelivery } from "@/modules/orders/delivery-service";
import { deliveryToday } from "@/modules/delivery/preferences";
import { urgentUnscheduledDelivery } from "@/modules/orders/delivery-deadline";
import { dispatchNotifications } from "@/modules/notifications/worker";
it("assigns a driver, rejects stale edits and keeps order status unchanged", async () => {
  const db = await getDb();
  const [user] = await db
    .insert(users)
    .values({ phone: `log-${crypto.randomUUID()}`, passwordHash: "test", role: "LOGISTICS" })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: `TEST-${crypto.randomUUID()}`,
      customerName: "Покупатель",
      customerPhone: "+992931234567",
      deliveryAddress: "Рудаки 10",
      status: "CONFIRMED",
      vehicleType: "GAZELLE",
      neededByDate: deliveryToday(new Date(Date.now() + 86_400_000)),
      preferredDeliveryDate: deliveryToday(),
    })
    .returning();
  const urgent = () =>
    db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.id, order.id), urgentUnscheduledDelivery()));
  expect(await urgent()).toEqual([{ id: order.id }]);
  const input = {
    driverName: "Анвар Водитель",
    driverPhone: "931234567",
    vehiclePlate: "0123 AA 01",
    confirmedDeliveryDate: deliveryToday(),
    expectedUpdatedAt: order.updatedAt.toISOString(),
  };
  await assignOrderDelivery({ ...user, role: "LOGISTICS" }, order.id, input);
  const [saved] = await db.select().from(orders).where(eq(orders.id, order.id));
  expect(saved.driverName).toBe(input.driverName);
  expect(saved.driverPhone).toBe("+992931234567");
  expect(saved.status).toBe("CONFIRMED");
  expect(saved.confirmedDeliveryDate).toBe(input.confirmedDeliveryDate);
  expect(saved.neededByDate).toBe(order.neededByDate);
  expect(await urgent()).toEqual([]);
  await expect(
    assignOrderDelivery({ ...user, role: "LOGISTICS" }, order.id, input),
  ).rejects.toThrow(/изменён/);
  await expect(
    assignOrderDelivery({ ...user, role: "CUSTOMER" }, order.id, {
      ...input,
      expectedUpdatedAt: saved.updatedAt.toISOString(),
    }),
  ).rejects.toThrow(/прав|доступ/);
});
it("does not assign a driver to a pickup order", async () => {
  const db = await getDb();
  const [user] = await db
    .insert(users)
    .values({ phone: `log-${crypto.randomUUID()}`, passwordHash: "test", role: "LOGISTICS" })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: `TEST-${crypto.randomUUID()}`,
      customerName: "Покупатель",
      customerPhone: "+992931234567",
      deliveryAddress: "",
      status: "CONFIRMED",
      vehicleType: "PICKUP",
    })
    .returning();
  await expect(
    assignOrderDelivery({ ...user, role: "LOGISTICS" }, order.id, {
      driverName: "Анвар",
      driverPhone: "931234567",
      vehiclePlate: "0123 AA 01",
      expectedUpdatedAt: order.updatedAt.toISOString(),
    }),
  ).rejects.toThrow(/Самовывоз|самовывоз/);
});

it("queues an email for a confirmed date and skips a reminder if the delivery moves", async () => {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.role, "LOGISTICS")).limit(1);
  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: `TEST-${crypto.randomUUID()}`,
      customerName: "Покупатель",
      customerPhone: "+992931234567",
      customerEmail: "delivery@example.test",
      deliveryAddress: "Рудаки 10",
      status: "CONFIRMED",
      vehicleType: "GAZELLE",
    })
    .returning();
  const firstDate = deliveryToday(new Date(Date.now() + 2 * 86_400_000));
  const laterDate = deliveryToday(new Date(Date.now() + 3 * 86_400_000));
  const actor = { id: user.id, role: "LOGISTICS" as const };
  const input = { driverName: "Анвар", driverPhone: "931234567", vehiclePlate: "0123 AA 01" };
  const first = await assignOrderDelivery(actor, order.id, {
    ...input,
    confirmedDeliveryDate: firstDate,
    expectedUpdatedAt: order.updatedAt.toISOString(),
  });
  await assignOrderDelivery(actor, order.id, {
    ...input,
    confirmedDeliveryDate: laterDate,
    expectedUpdatedAt: first.updatedAt,
  });
  const messages = await db
    .select()
    .from(notificationOutbox)
    .where(eq(notificationOutbox.entityId, order.id));
  expect(messages).toHaveLength(2);
  const oldReminder = messages.find((message) => message.version === firstDate)!;
  const reminder = messages.find((message) => message.version === laterDate)!;
  expect(reminder.channel).toBe("email");
  const sent: string[] = [];
  const transport = {
    provider: "test",
    async send(message: { body: string }) {
      sent.push(message.body);
      return { providerMessageId: "test-delivery-reminder" };
    },
  };
  await dispatchNotifications(db, transport, {
    channel: "email",
    onlyIds: [oldReminder.id],
    now: oldReminder.availableAt,
  });
  expect(sent).toEqual([]);
  await dispatchNotifications(db, transport, {
    channel: "email",
    onlyIds: [reminder.id],
    now: reminder.availableAt,
  });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain("Доставка заказа");
});
