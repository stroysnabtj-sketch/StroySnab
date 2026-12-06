import { getTranslator } from "@/i18n/server";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, ClipboardList, Gift, MapPin, ShoppingBag } from "lucide-react";
import { getDb } from "@/db";
import { customers, orders } from "@/db/schema";
import { requirePageUser } from "@/modules/auth/page";
import { customerRequestRows } from "./requests/data";
import { CustomerRequestList } from "@/components/customer-request-list";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { LogoutButton } from "@/components/auth/logout-button";
import { formatTJS } from "@/modules/system/money";
import { formatDateTime } from "@/i18n";
import styles from "@/components/account.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Личный кабинет — Stroysnab.tj" };
const statuses: Record<string, string> = {
  NEW: "Ожидает подтверждения",
  CONFIRMED: "Подтверждён",
  DISPATCHED: "В доставке",
  DELIVERED: "Получен",
  CANCELLED: "Отменён",
};

export default async function AccountPage() {
  const tr = await getTranslator();
  const user = await requirePageUser(["CUSTOMER"], "/account");
  const db = await getDb();
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.userId, user.id))
    .limit(1);
  const [items, requests] = await Promise.all([
    customer
      ? db
          .select({
            id: orders.id,
            orderNumber: orders.orderNumber,
            status: orders.status,
            totalDirams: orders.totalDirams,
            createdAt: orders.createdAt,
          })
          .from(orders)
          .where(eq(orders.customerId, customer.id))
          .orderBy(desc(orders.createdAt))
      : Promise.resolve([]),
    customerRequestRows(user),
  ]);
  const activeOrders = items.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.status));
  const shownOrders = activeOrders.length ? activeOrders.slice(0, 4) : items.slice(0, 2);
  const offers = requests.filter((request) => request.group === "offered");
  const displayName = customer?.fullName?.trim() || tr("Покупатель");
  const initial = displayName.slice(0, 1).toUpperCase();
  const ordersHint = activeOrders.length
    ? `${activeOrders.length} ${tr("в работе")}`
    : items.length
      ? `${tr("Всего")}: ${items.length}`
      : tr("История покупок");

  return (
    <CustomerWorkspace
      title={tr("Обзор")}
      identity={customer?.fullName || user.phone || user.email}
      actions={
        <Link href="/request" className="button button-primary">
          {tr("Отправить список")}
        </Link>
      }
    >
      <section className={styles.accountWelcomeCard} aria-label={tr("Профиль покупателя")}>
        <div className={styles.accountWelcomeLeft}>
          <span className={styles.avatar} aria-hidden="true">
            {initial}
          </span>
          <div>
            <strong>{displayName}</strong>
            <span>{user.phone || user.email}</span>
          </div>
        </div>
        <Link href="/account/profile" className="button button-secondary">
          {tr("Настройки")}
        </Link>
      </section>

      <nav className={styles.quickTiles} aria-label={tr("Быстрые разделы")}>
        <Link href="/account/orders" className={styles.quickTile}>
          <span className={styles.quickTileIcon} aria-hidden="true">
            <ShoppingBag size={19} />
          </span>
          <div>
            <strong>{tr("Мои заказы")}</strong>
            <span>{ordersHint}</span>
          </div>
        </Link>
        <Link href="/request" className={`${styles.quickTile} ${styles.quickTilePrimary}`}>
          <span className={styles.quickTileIcon} aria-hidden="true">
            <ClipboardList size={19} />
          </span>
          <div>
            <strong>{tr("Расчёт по списку")}</strong>
            <span>{tr("Фото списка или смета")}</span>
          </div>
        </Link>
        <Link href="/account/addresses" className={styles.quickTile}>
          <span className={styles.quickTileIcon} aria-hidden="true">
            <MapPin size={19} />
          </span>
          <div>
            <strong>{tr("Адреса доставки")}</strong>
            <span>{tr("Куда привозить материалы")}</span>
          </div>
        </Link>
        <Link href="/account/referral" className={styles.quickTile}>
          <span className={styles.quickTileIcon} aria-hidden="true">
            <Gift size={19} />
          </span>
          <div>
            <strong>{tr("Бонусы за друга")}</strong>
            <span>{tr("Делитесь ссылкой и копите")}</span>
          </div>
        </Link>
      </nav>

      <div className={styles.overviewColumns}>
        <section className={styles.panel}>
          <div className={styles.sectionHead}>
            <h2>{tr(activeOrders.length ? "Активные заказы" : "Недавние заказы")}</h2>
            <Link href="/account/orders">
              {tr("Все заказы")}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {shownOrders.length ? (
            <div>
              {shownOrders.map((order) => {
                const isLive = !["DELIVERED", "CANCELLED"].includes(order.status);
                return (
                  <Link key={order.id} href={`/orders/${order.id}`} className={styles.recentOrder}>
                    <div>
                      <strong>{order.orderNumber}</strong>
                      <span>{formatDateTime(order.createdAt)}</span>
                    </div>
                    <div>
                      <strong>{formatTJS(order.totalDirams)}</strong>
                      <span
                        className={`${styles.status} ${order.status === "DELIVERED" ? styles.success : ""}`}
                        data-live={isLive || undefined}
                      >
                        {tr(statuses[order.status] ?? order.status)}
                      </span>
                    </div>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className={styles.empty}>
              <ShoppingBag size={28} aria-hidden="true" />
              <h3>{tr("Активных заказов нет")}</h3>
              <Link href="/catalog" className="button button-primary">
                {tr("Открыть каталог")}
              </Link>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.sectionHead}>
            <h2>{tr("Готовые расчёты по заявкам")}</h2>
            <Link href="/account/requests">
              {tr("Все")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {offers.length > 0 ? (
            <CustomerRequestList items={offers.slice(0, 4)} />
          ) : requests.length > 0 ? (
            <div className={styles.empty}>
              <ClipboardList size={28} aria-hidden="true" />
              <h3>{tr("Заявки в работе")}</h3>
              <p>{tr("Как только менеджер подготовит смету, она появится здесь.")}</p>
              <Link href="/account/requests" className="button button-secondary">
                {tr("Открыть заявки")}
              </Link>
            </div>
          ) : (
            <div className={styles.empty}>
              <ClipboardList size={28} aria-hidden="true" />
              <h3>{tr("Нужен расчёт по списку?")}</h3>
              <p>
                {tr(
                  "Пришлите фото списка или смету — мы сами подберём материалы и посчитаем доставку.",
                )}
              </p>
              <Link href="/request" className="button button-primary">
                {tr("Отправить список")}
              </Link>
            </div>
          )}
        </section>
      </div>

      <div className={styles.mobileLogoutBox}>
        <LogoutButton />
      </div>
    </CustomerWorkspace>
  );
}
