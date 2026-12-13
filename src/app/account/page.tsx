import { getTranslator } from "@/i18n/server";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Gift,
  Heart,
  MapPin,
  PackageCheck,
  Settings,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { getDb } from "@/db";
import { addresses, customers, orders } from "@/db/schema";
import { requirePageUser } from "@/modules/auth/page";
import { customerRequestRows } from "./requests/data";
import { AvatarUploader } from "@/components/avatar-uploader";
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
  const [items, requests, [defaultAddress]] = await Promise.all([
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
    customer
      ? db.select({ label: addresses.label, city: addresses.city, street: addresses.street })
          .from(addresses)
          .where(and(eq(addresses.customerId, customer.id), eq(addresses.isDefault, "true")))
          .limit(1)
      : Promise.resolve([]),
  ]);
  const activeOrders = items.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.status));
  const shownOrders = activeOrders.length ? activeOrders.slice(0, 4) : items.slice(0, 3);
  const displayName = customer?.fullName?.trim() || tr("Покупатель");
  const contactLine = user.phone || user.email || "";
  const ordersHint = activeOrders.length
    ? `${activeOrders.length} ${tr("в работе")}`
    : items.length
      ? `${tr("Всего")}: ${items.length}`
      : tr("История покупок");

  const lastOrder = items[0];
  const essentials = (
    <section className={styles.accountEssentials} aria-label={tr("Сводка кабинета")}>
      <Link href={lastOrder ? "/orders/" + lastOrder.id : "/account/orders"}>
        <span>{tr("Последний заказ")}</span>
        <strong>{lastOrder ? lastOrder.orderNumber : tr("Заказов пока нет")}</strong>
        {lastOrder && <span>{tr(statuses[lastOrder.status] ?? lastOrder.status)}</span>}
      </Link>
      <Link href="/account/addresses">
        <span>{tr("Основной адрес")}</span>
        <strong>{defaultAddress
          ? [defaultAddress.city, defaultAddress.street].filter(Boolean).join(", ") || defaultAddress.label
          : tr("Добавить адрес")}</strong>
      </Link>
    </section>
  );

  return (
    <CustomerWorkspace
      title={tr("Обзор")}
      identity={customer?.fullName || user.phone || user.email}
      profileHome
    >
      {/* Desktop Dashboard Overview (> 860px) */}
      <div className={styles.desktopAccountOverview}>
        <header className={styles.desktopOverviewHero}>
          <div className={styles.desktopOverviewIntro}>
            <span className={styles.desktopOverviewKicker}>{tr("Личный кабинет")}</span>
            <h1>
              {tr("Здравствуйте")}, {displayName}
            </h1>
            {contactLine && <p>{contactLine}</p>}
          </div>
          <div className={styles.desktopOverviewActions}>
            <Link href="/request" className="button button-primary">
              <span>{tr("Отправить список")}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/catalog" className="button button-secondary">
              {tr("В каталог")}
            </Link>
          </div>
        </header>

        {essentials}
        <section className={styles.desktopKpiGrid} aria-label={tr("Сводка кабинета")}>
          <Link href="/account/orders?tab=active" className={styles.desktopKpiCard}>
            <span className={styles.desktopKpiIcon} aria-hidden="true">
              <PackageCheck size={20} />
            </span>
            <div className={styles.desktopKpiBody}>
              <strong>{activeOrders.length}</strong>
              <span>{tr("Активные заказы")}</span>
            </div>
          </Link>

          <Link href="/account/orders" className={styles.desktopKpiCard}>
            <span className={styles.desktopKpiIcon} aria-hidden="true">
              <ShoppingBag size={20} />
            </span>
            <div className={styles.desktopKpiBody}>
              <strong>{items.length}</strong>
              <span>{tr("Всего заказов")}</span>
            </div>
          </Link>

          <Link href="/account/requests" className={styles.desktopKpiCard}>
            <span className={styles.desktopKpiIcon} aria-hidden="true">
              <ClipboardList size={20} />
            </span>
            <div className={styles.desktopKpiBody}>
              <strong>{requests.length}</strong>
              <span>{tr("Заявки на расчёт")}</span>
            </div>
          </Link>
        </section>

        <div className={styles.desktopOverviewColumns}>
          <section className={styles.desktopPanelCard}>
            <div className={styles.sectionHead}>
              <h2>{tr(activeOrders.length ? "Активные заказы" : "Недавние заказы")}</h2>
              <Link href="/account/orders">
                {tr("Все заказы")}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            {shownOrders.length > 0 ? (
              <div className={styles.desktopRecentList}>
                {shownOrders.map((order) => {
                  const isLive = !["DELIVERED", "CANCELLED"].includes(order.status);
                  return (
                    <Link
                      key={order.id}
                      href={`/orders/${order.id}`}
                      className={styles.desktopRecentRow}
                    >
                      <div className={styles.desktopRecentMeta}>
                        <strong>{order.orderNumber}</strong>
                        <span>{formatDateTime(order.createdAt)}</span>
                      </div>
                      <div className={styles.desktopRecentRight}>
                        <strong>{formatTJS(order.totalDirams)}</strong>
                        <span
                          className={`${styles.status} ${order.status === "DELIVERED" ? styles.success : ""}`}
                          data-live={isLive || undefined}
                        >
                          {tr(statuses[order.status] ?? order.status)}
                        </span>
                      </div>
                      <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className={styles.desktopEmptyOrders}>
                <span className={styles.desktopEmptyIcon} aria-hidden="true">
                  <ShoppingBag size={22} />
                </span>
                <strong>{tr("Заказов пока нет")}</strong>
                <p>{tr("Выберите стройматериалы в каталоге или загрузите список для расчёта.")}</p>
                <div className={styles.emptyActions}>
                  <Link href="/catalog" className="button button-primary">
                    {tr("Перейти в каталог")}
                  </Link>
                  <Link href="/request" className="button button-secondary">
                    {tr("Запросить расчёт")}
                  </Link>
                </div>
              </div>
            )}
          </section>

          <section className={styles.desktopPanelCard} aria-label={tr("Быстрые разделы")}>
            <div className={styles.sectionHead}>
              <h2>{tr("Быстрые разделы")}</h2>
            </div>
            <div className={styles.desktopQuickList}>
              <Link href="/request" className={styles.desktopQuickItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Расчёт по списку или фото")}</strong>
                  <span>{tr("Подготовим смету и КП по накладной")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/account/addresses" className={styles.desktopQuickItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <MapPin size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Адреса доставки")}</strong>
                  <span>{tr("Объекты, склады и точки на карте")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/account/referral" className={styles.desktopQuickItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <Gift size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Бонусы за друга")}</strong>
                  <span>{tr("Скидка для друзей и бонус вам")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/account/profile" className={styles.desktopQuickItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <Settings size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Настройки профиля")}</strong>
                  <span>{tr("Контакты, реквизиты и вход")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Mobile Immersive Layered Profile Sheet (<= 860px) */}
      <div className={styles.mobileAccountOverview}>
        <section className={styles.profileSheetCard} aria-label={tr("Мой кабинет")}>
          <AvatarUploader variant="cover" />

          <div className={styles.profileSheetBody}>
            <span className={styles.profileSheetHandle} aria-hidden="true" />

            <div className={styles.profileIdentityRow}>
              <div className={styles.profileIdentityMeta}>
                <h2>{displayName}</h2>
                <p>{contactLine}</p>
              </div>
            </div>

            {essentials}
            <div className={styles.profileMetricGrid}>
              <Link href="/account/orders" className={styles.profileMetricCard}>
                <strong>{activeOrders.length}</strong>
                <span>{tr("в работе")}</span>
              </Link>
              <Link href="/account/orders" className={styles.profileMetricCard}>
                <strong>{items.length}</strong>
                <span>{tr("Всего заказов")}</span>
              </Link>
              <Link href="/account/requests" className={styles.profileMetricCard}>
                <strong>{requests.length}</strong>
                <span>{tr("Заявки")}</span>
              </Link>
            </div>

            <nav className={styles.profileMenuList} aria-label={tr("Разделы профиля")}>
              <Link href="/account/orders" className={styles.profileMenuItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <ShoppingBag size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Мои заказы")}</strong>
                  <span>{ordersHint}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/account/requests" className={styles.profileMenuItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <ClipboardList size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Заявки и расчёт")}</strong>
                  <span>{tr("Список материалов или фото")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/favorites" className={styles.profileMenuItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <Heart size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Избранное")}</strong>
                  <span>{tr("Сохранённые товары")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>

              <Link href="/account/profile" className={styles.profileMenuItem}>
                <span className={styles.profileMenuIcon} aria-hidden="true">
                  <Settings size={18} />
                </span>
                <div className={styles.profileMenuCopy}>
                  <strong>{tr("Настройки")}</strong>
                  <span>{tr("Личные данные, адреса и бонусы")}</span>
                </div>
                <ChevronRight size={17} className={styles.profileMenuArrow} aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </section>

        {shownOrders.length > 0 && (
          <section className={`${styles.panel} ${styles.profileRecentPanel}`}>
            <div className={styles.sectionHead}>
              <h2>{tr(activeOrders.length ? "Активные заказы" : "Недавние заказы")}</h2>
              <Link href="/account/orders">
                {tr("Все заказы")}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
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
          </section>
        )}

        <div className={styles.profileLogoutWrap}>
          <LogoutButton />
        </div>
      </div>
    </CustomerWorkspace>
  );
}
