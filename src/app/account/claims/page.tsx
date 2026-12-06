import Link from "next/link";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { claimPageNumber, OrderClaimDetails, OrderClaimsPager } from "@/components/order-claim-details";
import styles from "@/components/order-claims.module.css";
import { translate } from "@/i18n/storefront";
import { getLocale } from "@/i18n/server";
import { requirePageUser } from "@/modules/auth/page";
import { listCustomerOrderClaims } from "@/modules/orders/claims";

export const metadata = { title: "Рекламации — Stroysnab.tj" };

export default async function AccountClaims({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await requirePageUser(["CUSTOMER"], "/account/claims");
  const [locale, params] = await Promise.all([getLocale(), searchParams]);
  const tr = (text: string) => translate(text, locale);
  const page = claimPageNumber(params.page);
  const { rows, hasNext } = await listCustomerOrderClaims(actor, page);
  return (
    <CustomerWorkspace
      title="Возврат и обращения"
      identity={actor.phone || actor.email}
      actions={<Link className="button button-secondary" href="/account/orders">{tr("К заказам")}</Link>}
    >
      <section className={styles.list} aria-label={tr("Мои рекламации")}>
        {rows.map((claim) => (
          <article key={claim.id} className={styles.card}>
            <OrderClaimDetails claim={claim} orderHref={`/orders/${claim.orderId}`} locale={locale} tr={tr} />
          </article>
        ))}
        {rows.length === 0 && (
          <div className={styles.card}>
            <h2>{tr(page === 1 ? "Рекламаций пока нет" : "Рекламации не найдены")}</h2>
            {page === 1 && <p>{tr("Вы можете сообщить о проблеме с товаром на странице полученного заказа.")}</p>}
          </div>
        )}
      </section>
      <OrderClaimsPager page={page} hasNext={hasNext} href={(next) => `/account/claims?page=${next}`} tr={tr} />
    </CustomerWorkspace>
  );
}
