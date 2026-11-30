import Link from "next/link";
import { Workspace } from "@/components/workspace";
import { claimPageNumber, OrderClaimDetails, OrderClaimsPager } from "@/components/order-claim-details";
import { OrderClaimReview } from "@/components/order-claim-review";
import claimStyles from "@/components/order-claims.module.css";
import styles from "@/components/workspace-design.module.css";
import { requirePagePermission } from "@/modules/auth/page";
import { isOrderClaimStatus, ORDER_CLAIM_LABELS } from "@/modules/orders/claim-status";
import { listManagedOrderClaims } from "@/modules/orders/claims";
import { hasPermission } from "@/modules/rbac/permissions";

export const metadata = { title: "Рекламации — Stroysnab.tj" };

const filters = { active: "В работе", ...ORDER_CLAIM_LABELS, all: "Все" };

export default async function AdminClaims({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const actor = await requirePagePermission("orders:read", "/admin/claims");
  const params = await searchParams;
  const status = params.status === "all" || (params.status && isOrderClaimStatus(params.status)) ? params.status : "active";
  const page = claimPageNumber(params.page);
  const { rows, hasNext } = await listManagedOrderClaims(actor, page, status);
  const canManage = hasPermission(actor.role, "orders:manage");
  const href = (status: keyof typeof filters, page = 1) => {
    const query = new URLSearchParams();
    if (status !== "active") query.set("status", status);
    if (page > 1) query.set("page", String(page));
    return query.size ? `/admin/claims?${query}` : "/admin/claims";
  };
  return (
    <Workspace kind="admin">
      <header className={styles.pageHeading}>
        <div><h1>Рекламации</h1></div>
      </header>
      <nav className={styles.statusTabs} aria-label="Фильтр рекламаций">
        {(Object.keys(filters) as Array<keyof typeof filters>).map((key) => (
          <Link key={key} href={href(key)} aria-current={status === key ? "page" : undefined}>
            {filters[key]}
          </Link>
        ))}
      </nav>
      <section className={claimStyles.list} aria-label="Очередь рекламаций">
        {rows.length === 0 && <div className={styles.resourceState}><strong>Рекламации не найдены</strong></div>}
        {rows.map((claim) => (
          <article key={claim.id} className={claimStyles.card}>
            <OrderClaimDetails claim={claim} orderHref={`/admin/orders/${claim.orderId}`} />
            <p className="muted">{claim.customerName}</p>
            {canManage && (claim.status === "OPEN" || claim.status === "IN_REVIEW") && (
              <OrderClaimReview key={claim.status} id={claim.id} status={claim.status} />
            )}
          </article>
        ))}
      </section>
      <OrderClaimsPager page={page} hasNext={hasNext} href={(next) => href(status, next)} />
    </Workspace>
  );
}
