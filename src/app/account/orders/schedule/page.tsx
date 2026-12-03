import Link from "next/link";
import { and, asc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { getLocale, getTranslator } from "@/i18n/server";
import { formatDate } from "@/i18n";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { Badge } from "@/components/ui";
import { requirePageUser } from "@/modules/auth/page";
import { getDb } from "@/db";
import { constructionProjects, customers, orders } from "@/db/schema";
import { deliveryDeadline } from "@/modules/orders/delivery-deadline";
import styles from "@/components/account.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Расписание поставок — Stroysnab.tj" };

export default async function DeliverySchedule() {
  const [user, tr, locale] = await Promise.all([
    requirePageUser(["CUSTOMER"], "/account/orders/schedule"),
    getTranslator(),
    getLocale(),
  ]);
  const db = await getDb();
  const scheduleDate = sql<string>`coalesce(${orders.confirmedDeliveryDate}, ${orders.neededByDate})`;
  const rows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      vehicleType: orders.vehicleType,
      city: orders.deliveryCity,
      address: orders.deliveryAddress,
      neededByDate: orders.neededByDate,
      confirmedDeliveryDate: orders.confirmedDeliveryDate,
      projectName: constructionProjects.name,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .leftJoin(constructionProjects, eq(orders.projectId, constructionProjects.id))
    .where(and(
      eq(customers.userId, user.id),
      ne(orders.vehicleType, "PICKUP"),
      inArray(orders.status, ["NEW", "CONFIRMED", "DISPATCHED"]),
      isNotNull(scheduleDate),
    ))
    .orderBy(asc(scheduleDate), asc(orders.createdAt), asc(orders.id));
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const date = row.confirmedDeliveryDate ?? row.neededByDate;
    if (!date) continue;
    const group = groups.get(date) ?? [];
    group.push(row);
    groups.set(date, group);
  }
  const now = new Date();

  return (
    <CustomerWorkspace
      title={tr("Расписание поставок")}
      identity={user.phone}
      actions={
        <Link href="/account/orders" className="button button-secondary">
          {tr("Все заказы")}
        </Link>
      }
    >
      {groups.size ? (
        <div className={styles.orderList}>
          {[...groups].map(([date, deliveries]) => (
            <section key={date} className={styles.panel}>
              <h2>
                <time dateTime={date}>{formatDate(date, locale)}</time>
              </h2>
              <div className={styles.orderList}>
                {deliveries.map((row) => {
                  const deadline = deliveryDeadline(row, now);
                  return (
                    <article key={row.id} className={styles.orderCard}>
                      <div className={styles.orderTop}>
                        <Link href={`/orders/${row.id}`} className={styles.textLink}>
                          {row.orderNumber}<ArrowUpRight size={16} aria-hidden="true" />
                        </Link>
                        {deadline && <Badge tone={deadline.tone}>{tr(deadline.label)}</Badge>}
                      </div>
                      <div className={styles.orderBody}>
                        <div className={styles.delivery}>
                          <CalendarDays size={18} aria-hidden="true" />
                          <div>
                            <strong>{row.projectName ?? tr("Доставка")}</strong>
                            <p>{[row.city, row.address].filter(Boolean).join(", ")}</p>
                          </div>
                        </div>
                        <dl className={styles.amounts}>
                          {row.neededByDate && (
                            <div>
                              <dt>{tr("Нужно к дате")}</dt>
                              <dd>{formatDate(row.neededByDate, locale)}</dd>
                            </div>
                          )}
                          <div>
                            <dt>{tr("Подтверждённая дата доставки")}</dt>
                            <dd>
                              {row.confirmedDeliveryDate
                                ? formatDate(row.confirmedDeliveryDate, locale)
                                : tr("Дата не подтверждена")}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className={`${styles.panel} ${styles.empty}`}>
          <CalendarDays size={28} aria-hidden="true" />
          <h2>{tr("Поставок с датой пока нет")}</h2>
          <p>{tr("Здесь появятся текущие заказы с указанным сроком или подтверждённой датой доставки.")}</p>
        </div>
      )}
    </CustomerWorkspace>
  );
}
