import Link from "next/link";
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import {
  ArrowRight,
  Package,
  Store,
  ClipboardList,
  MessageSquareWarning,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Workspace } from "@/components/workspace";
import { requirePageUser } from "@/modules/auth/page";
import { ROLES, hasPermission } from "@/modules/rbac/permissions";
import { getDb } from "@/db";
import { orderItems, orders, products, suppliers, productRequests } from "@/db/schema";
import { formatTJS } from "@/modules/system/money";
import { ORDER_STATUS_LABELS } from "@/modules/orders/status";
import { AdminProductDocumentExpiry } from "@/components/admin-product-document-expiry";
import { urgentUnscheduledDelivery } from "@/modules/orders/delivery-deadline";
import { countOpenOrderClaims } from "@/modules/orders/claims";
import styles from "@/components/workspace-design.module.css";
export const dynamic = "force-dynamic";
export default async function AdminPage() {
  const actor = await requirePageUser(
    ROLES.filter((r) => !["GUEST", "CUSTOMER", "SUPPLIER_OWNER", "SUPPLIER_STAFF"].includes(r)),
    "/admin",
  );
  const db = await getDb();
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(actor.role, permission);
  const [
    orderStats,
    productStats,
    shopStats,
    requestStats,
    recent,
    pending,
    urgentDeliveries,
    openClaims,
    [savings],
  ] = await Promise.all([
    can("orders:read")
      ? db
          .select({
            value: sql<number>`count(*) filter(where status not in ('CANCELLED','DELIVERED'))::int`,
            newCount: sql<number>`count(*) filter(where status='NEW')::int`,
          })
          .from(orders)
      : Promise.resolve([]),
    can("catalog:manage")
      ? db
          .select({
            value: sql<number>`count(*) filter(where status='PENDING')::int`,
            total: sql<number>`count(*)::int`,
          })
          .from(products)
      : Promise.resolve([]),
    can("suppliers:manage")
      ? db
          .select({
            value: sql<number>`count(*) filter(where status='ACTIVE')::int`,
            pending: sql<number>`count(*) filter(where status='PENDING')::int`,
          })
          .from(suppliers)
      : Promise.resolve([]),
    can("product_requests:manage")
      ? db
          .select({ value: sql<number>`count(*) filter(where status='NEW')::int` })
          .from(productRequests)
      : Promise.resolve([]),
    can("orders:read")
      ? db
          .select({
            id: orders.id,
            orderNumber: orders.orderNumber,
            customerName: orders.customerName,
            status: orders.status,
            totalDirams: orders.totalDirams,
          })
          .from(orders)
          .orderBy(desc(orders.createdAt))
          .limit(5)
      : Promise.resolve([]),
    can("catalog:manage")
      ? db
          .select({ id: products.id, name: products.nameRu, sku: products.sku })
          .from(products)
          .where(eq(products.status, "PENDING"))
          .orderBy(desc(products.updatedAt))
          .limit(5)
      : Promise.resolve([]),
    can("orders:read") || can("deliveries:manage")
      ? db
          .select({ value: sql<number>`count(*)::int` })
          .from(orders)
          .where(urgentUnscheduledDelivery())
      : Promise.resolve([]),
    can("orders:read") ? countOpenOrderClaims() : null,
    can("orders:read")
      ? db
          .select({
            orders: sql<number>`count(distinct ${orders.id})::int`,
            coverage: sql<number>`count(*)::int`,
            reference: sql<string>`coalesce(sum(round(${orderItems.referencePriceDirams} * ${orderItems.qty})), 0)::text`,
            actual: sql<string>`coalesce(sum(${orderItems.subtotalDirams}), 0)::text`,
          })
          .from(orderItems)
          .innerJoin(orders, eq(orders.id, orderItems.orderId))
          .where(
            and(
              eq(orders.status, "DELIVERED"),
              gte(orders.createdAt, new Date(Date.now() - 30 * 86_400_000)),
              isNotNull(orderItems.referencePriceDirams),
            ),
          )
      : Promise.resolve([]),
  ]);
  const [deliveryCount] = can("deliveries:manage")
    ? await db
        .select({ value: sql<number>`count(*)::int` })
        .from(orders)
        .where(sql`vehicle_type != 'PICKUP' and status not in ('DELIVERED','CANCELLED')`)
    : [];
  const cards = [
    ...(openClaims === null
      ? []
      : [
          {
            href: "/admin/claims",
            label: "Открытые рекламации",
            value: openClaims,
            note: "Новые и на рассмотрении",
            icon: MessageSquareWarning,
            attention: openClaims > 0,
          },
        ]),
    ...(urgentDeliveries[0]
      ? [
          {
            href: `${can("orders:read") ? "/admin/orders" : "/admin/deliveries"}?delivery=urgent`,
            label: "Поставки без подтверждённой даты",
            value: urgentDeliveries[0].value,
            note: "Срок в ближайшие 48 ч или уже прошёл",
            icon: Truck,
            attention: urgentDeliveries[0].value > 0,
          },
        ]
      : []),
    ...(deliveryCount
      ? [
          {
            href: "/admin/deliveries",
            label: "Доставки в работе",
            value: deliveryCount.value,
            note: "Транспорт и назначение водителей",
            icon: Truck,
            attention: false,
          },
        ]
      : []),
    ...(orderStats[0]
      ? [
          {
            href: "/admin/orders",
            label: "Заказы в работе",
            value: orderStats[0].value,
            note: `${orderStats[0].newCount} ожидают подтверждения`,
            icon: ShoppingBag,
            attention: orderStats[0].newCount > 0,
          },
        ]
      : []),
    ...(productStats[0]
      ? [
          {
            href: "/admin/catalog?status=PENDING",
            label: "Товары на модерации",
            value: productStats[0].value,
            note: `Всего в каталоге: ${productStats[0].total}`,
            icon: Package,
            attention: productStats[0].value > 0,
          },
        ]
      : []),
    ...(shopStats[0]
      ? [
          {
            href: "/admin/suppliers",
            label: "Активные магазины",
            value: shopStats[0].value,
            note: `${shopStats[0].pending} ожидают подключения`,
            icon: Store,
            attention: false,
          },
        ]
      : []),
    ...(requestStats[0]
      ? [
          {
            href: "/admin/product-requests?status=NEW",
            label: "Новые заявки",
            value: requestStats[0].value,
            note: "Запросы покупателей на материалы",
            icon: ClipboardList,
            attention: requestStats[0].value > 0,
          },
        ]
      : []),
  ];
  return (
    <Workspace kind="admin" newRequestsCount={requestStats[0]?.value}>
      <header className={styles.pageHeading}>
        <div>
          <h1>Обзор</h1>
          <p>Заказы, ассортимент и задачи, требующие внимания.</p>
        </div>
        <span className={styles.headingMeta}>Управление платформой</span>
      </header>
      <div className={styles.metrics}>
        {cards.map((card) => (
          <Link
            href={card.href}
            className={styles.metric}
            data-attention={card.attention}
            key={card.href}
          >
            <div className={styles.metricTop}>
              <span>{card.label}</span>
              <card.icon size={18} />
            </div>
            <strong>{card.value}</strong>
            <small>{card.note}</small>
          </Link>
        ))}
      </div>
      <div className={styles.dashboardGrid}>
        {can("orders:read") && (
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2>Последние заказы</h2>
              <Link href="/admin/orders">Все заказы →</Link>
            </div>
            <div className={styles.queue}>
              {recent.map((order) => (
                <Link className={styles.queueRow} href={`/admin/orders/${order.id}`} key={order.id}>
                  <div>
                    <strong>{order.orderNumber}</strong>
                    <small>{order.customerName}</small>
                  </div>
                  <span>
                    <strong>{formatTJS(order.totalDirams)}</strong>
                    <small>{ORDER_STATUS_LABELS[order.status] ?? order.status}</small>
                  </span>
                </Link>
              ))}
              {!recent.length && (
                <p className={styles.emptyText}>
                  Заказы появятся здесь после оформления покупателями.
                </p>
              )}
            </div>
          </section>
        )}
        {can("catalog:manage") && (
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2>Проверка товаров</h2>
              <Link href="/admin/catalog?status=PENDING">Открыть очередь →</Link>
            </div>
            <div className={styles.queue}>
              {pending.map((product) => (
                <Link
                  className={styles.queueRow}
                  href={`/admin/catalog?q=${encodeURIComponent(product.sku)}&status=PENDING`}
                  key={product.id}
                >
                  <div>
                    <strong>{product.name}</strong>
                    <small>{product.sku}</small>
                  </div>
                  <ArrowRight size={16} />
                </Link>
              ))}
              {!pending.length && <p className={styles.emptyText}>Все товары проверены.</p>}
            </div>
          </section>
        )}
        {(can("catalog:manage") || actor.role === "PROCUREMENT_MANAGER") && (
          <AdminProductDocumentExpiry canManage={can("catalog:manage")} />
        )}
        {savings && (
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2>Сравнение закупок за 30 дней</h2>
            </div>
            {savings.coverage ? (
              <div>
                <div style={{ paddingBottom: 14, borderBottom: "1px solid #edf1f6" }}>
                  <strong
                    style={{
                      display: "block",
                      fontSize: 28,
                      lineHeight: 1.2,
                      letterSpacing: "-0.03em",
                      fontVariantNumeric: "tabular-nums",
                      color: "#102f57",
                    }}
                  >
                    {formatTJS(BigInt(savings.reference) - BigInt(savings.actual))}
                  </strong>
                  <small className={styles.subtle}>
                    Разница к ценам сравнения за 30 дней
                  </small>
                </div>
                <div className={styles.resultsInfo} style={{ marginTop: 14 }}>
                  <span>По ценам сравнения</span>
                  <strong>{formatTJS(savings.reference)}</strong>
                </div>
                <div className={styles.resultsInfo} style={{ marginTop: 10 }}>
                  <span>Факт</span>
                  <strong>{formatTJS(savings.actual)}</strong>
                </div>
                <div className={styles.resultsInfo} style={{ marginTop: 10 }}>
                  <span>Доставленные заказы за 30 дней</span>
                  <strong>{savings.orders}</strong>
                </div>
                <div className={styles.resultsInfo} style={{ marginTop: 10 }}>
                  <span>Позиций с ценой сравнения</span>
                  <strong>{savings.coverage}</strong>
                </div>
              </div>
            ) : (
              <p className={styles.emptyText}>
                За период пока нет доставленных позиций с ценой сравнения.
              </p>
            )}
          </section>
        )}
        {!cards.length && (
          <section className={styles.panel}>
            <h2>Доступ к рабочим разделам</h2>
            <p className={styles.emptyText}>
              Для вашей роли пока не назначены рабочие разделы. Обратитесь к администратору
              платформы.
            </p>
          </section>
        )}
      </div>
    </Workspace>
  );
}
