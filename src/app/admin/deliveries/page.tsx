import Link from "next/link";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { Workspace } from "@/components/workspace";
import { Badge, DataTable } from "@/components/admin-ui";
import { DeliveryAssignment } from "@/components/delivery-assignment";
import { DeliveryDispatchMap } from "@/components/delivery-dispatch-map";
import { requirePagePermission } from "@/modules/auth/page";
import { hasPermission } from "@/modules/rbac/permissions";
import { ORDER_STATUS_LABELS } from "@/modules/orders/status";
import { deliveryDeadline, urgentUnscheduledDelivery } from "@/modules/orders/delivery-deadline";
import { TIME_SLOTS, VEHICLE_OPTIONS, deliveryDateLabel } from "@/modules/delivery/preferences";
import styles from "@/components/workspace-design.module.css";
export const dynamic = "force-dynamic";
export default async function DeliveriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; delivery?: string; page?: string }>;
}) {
  const actor = await requirePagePermission("deliveries:manage", "/admin/deliveries");
  const db = await getDb(),
    params = await searchParams,
    q = (params.q ?? "").trim().slice(0, 200),
    status = ORDER_STATUS_LABELS[params.status ?? ""] ? params.status! : "";
  const conditions = [ne(orders.vehicleType, "PICKUP")];
  const urgent = params.delivery === "urgent";
  const now = new Date();
  const urgencyCondition = urgent ? urgentUnscheduledDelivery(now) : undefined;
  if (urgencyCondition) conditions.push(urgencyCondition);
  if (status) conditions.push(eq(orders.status, status));
  if (q)
    conditions.push(
      or(
        ilike(orders.orderNumber, `%${q}%`),
        ilike(orders.customerName, `%${q}%`),
        ilike(orders.deliveryCity, `%${q}%`),
      )!,
    );
  const [count] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(...conditions));
  const dispatchLimit = 100;
  const dispatchConditions = and(
    ...conditions,
    inArray(orders.status, ["NEW", "CONFIRMED", "DISPATCHED"]),
  );
  const [dispatchCount] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(orders)
    .where(dispatchConditions);
  const deliveries = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      city: orders.deliveryCity,
      address: orders.deliveryAddress,
      lat: orders.deliveryLat,
      lng: orders.deliveryLng,
      date: orders.preferredDeliveryDate,
      timeSlot: orders.preferredTimeSlot,
    })
    .from(orders)
    .where(dispatchConditions)
    .orderBy(asc(orders.preferredDeliveryDate), desc(orders.createdAt), asc(orders.id))
    .limit(dispatchLimit);
  const pages = Math.max(1, Math.ceil(count.value / 20)),
    requested = Number(params.page ?? 1),
    page = Number.isSafeInteger(requested) ? Math.min(pages, Math.max(1, requested)) : 1;
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      city: orders.deliveryCity,
      address: orders.deliveryAddress,
      vehicleType: orders.vehicleType,
      date: orders.preferredDeliveryDate,
      timeSlot: orders.preferredTimeSlot,
      neededByDate: orders.neededByDate,
      confirmedDeliveryDate: orders.confirmedDeliveryDate,
      driverName: orders.driverName,
      driverPhone: orders.driverPhone,
      vehiclePlate: orders.vehiclePlate,
      updatedAt: orders.updatedAt,
    })
    .from(orders)
    .where(and(...conditions))
    .orderBy(...(urgent ? [asc(orders.neededByDate)] : []), desc(orders.createdAt), desc(orders.id))
    .limit(20)
    .offset((page - 1) * 20);
  const href = (n: number) =>
    `/admin/deliveries?${new URLSearchParams({ q, status, ...(urgent ? { delivery: "urgent" } : {}), page: String(n) })}`;
  return (
    <Workspace kind="admin">
      <header className={styles.pageHeading}>
        <div>
          <h1>Доставки</h1>
          <p>Транспорт, адреса и назначение водителей по заказам.</p>
        </div>
        <span className={styles.headingMeta}>Найдено: {count.value}</span>
      </header>
      <form className={styles.filterForm}>
        <input
          className="input"
          name="q"
          defaultValue={q}
          aria-label="Поиск доставок"
          placeholder="Заказ, город или получатель"
        />
        <select className="input" name="status" defaultValue={status} aria-label="Статус доставки">
          <option value="">Все статусы</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
        <select name="delivery" className="input" defaultValue={urgent ? "urgent" : ""} aria-label="Срок доставки">
          <option value="">Любой срок доставки</option>
          <option value="urgent">Срок ≤ 48 ч или прошёл, дата не подтверждена</option>
        </select>
        <button className="button button-primary">Найти</button>
      </form>
      <DeliveryDispatchMap
        canViewOrders={hasPermission(actor.role, "orders:read")}
        deliveries={deliveries}
        total={dispatchCount.value}
        limit={dispatchLimit}
      />
      <DataTable
        headers={[
          "Заказ",
          "Получатель и адрес",
          "Транспорт",
          "Сроки доставки",
          "Водитель",
          "Действие",
        ]}
      >
        {rows.map((order) => {
          const deadline = deliveryDeadline(order, now);
          return (
          <tr key={order.id}>
            <td>
              {hasPermission(actor.role, "orders:read") ? (
                <Link className="inline-link" href={`/admin/orders/${order.id}`}>
                  <strong>{order.orderNumber}</strong>
                </Link>
              ) : (
                <strong>{order.orderNumber}</strong>
              )}
              <br />
              <Badge
                tone={
                  order.status === "DELIVERED"
                    ? "success"
                    : order.status === "CANCELLED"
                      ? "danger"
                      : "info"
                }
              >
                {ORDER_STATUS_LABELS[order.status]}
              </Badge>
            </td>
            <td>
              <strong>{order.customerName}</strong>
              <br />
              {order.city}, {order.address}
              <br />
              <a className="inline-link" href={`tel:${order.customerPhone}`}>
                {order.customerPhone}
              </a>
            </td>
            <td>
              {VEHICLE_OPTIONS.find((row) => row.code === order.vehicleType)?.title ??
                order.vehicleType}
            </td>
            <td>
              {order.neededByDate && <div>Нужно к дате {deliveryDateLabel(order.neededByDate)}</div>}
              {order.confirmedDeliveryDate
                ? <strong>Подтверждено на {deliveryDateLabel(order.confirmedDeliveryDate)}</strong>
                : <div>Дата не подтверждена</div>}
              {order.date && (
                <div className="muted">
                  Пожелание: {deliveryDateLabel(order.date)} {TIME_SLOTS[order.timeSlot as keyof typeof TIME_SLOTS]}
                </div>
              )}
              {deadline && <Badge tone={deadline.tone}>{deadline.label}</Badge>}
            </td>
            <td>
              {order.driverName ? (
                <>
                  <strong>{order.driverName}</strong>
                  <br />
                  <a className="inline-link" href={`tel:${order.driverPhone}`}>
                    {order.driverPhone}
                  </a>
                  <br />
                  {order.vehiclePlate}
                </>
              ) : (
                "Не назначен"
              )}
            </td>
            <td>
              {hasPermission(actor.role, "deliveries:assign") &&
              ["CONFIRMED", "DISPATCHED"].includes(order.status) ? (
                <DeliveryAssignment
                  order={{ ...order, updatedAt: order.updatedAt.toISOString() }}
                />
              ) : order.status === "NEW" ? (
                <span className="muted">Ожидает подтверждения заказа</span>
              ) : (
                <span className="muted">
                  {["DELIVERED", "CANCELLED"].includes(order.status)
                    ? "Заказ завершён"
                    : "Назначение выполняет логист"}
                </span>
              )}
            </td>
          </tr>
          );
        })}
      </DataTable>
      {!rows.length && (
        <p className={styles.emptyText}>Доставки по выбранным условиям не найдены.</p>
      )}
      <div className="pagination">
        {page > 1 ? (
          <Link className="button button-secondary" href={href(page - 1)}>
            Назад
          </Link>
        ) : (
          <span />
        )}
        <span>
          {page} / {pages}
        </span>
        {page < pages ? (
          <Link className="button button-secondary" href={href(page + 1)}>
            Далее
          </Link>
        ) : (
          <span />
        )}
      </div>
    </Workspace>
  );
}
