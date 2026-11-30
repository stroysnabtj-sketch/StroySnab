import Link from "next/link";
import { Badge } from "@/components/ui";
import { formatDateTime, type Locale } from "@/i18n";
import { ORDER_CLAIM_LABELS, type OrderClaimStatus } from "@/modules/orders/claim-status";
import type { listCustomerOrderClaims } from "@/modules/orders/claims";
import styles from "./order-claims.module.css";

const statusTones = { OPEN: "warning", IN_REVIEW: "info", RESOLVED: "success", REJECTED: "danger" } as const satisfies Record<OrderClaimStatus, string>;

export function OrderClaimDetails({
  claim,
  orderHref,
  locale = "ru",
  tr = (text) => text,
}: {
  claim: Awaited<ReturnType<typeof listCustomerOrderClaims>>["rows"][number];
  orderHref: string;
  locale?: Locale;
  tr?: (text: string) => string;
}) {
  return (
    <>
      <header className={styles.claimHeader}>
        <h2>{claim.productName}</h2>
        <Badge tone={statusTones[claim.status]}>{tr(ORDER_CLAIM_LABELS[claim.status])}</Badge>
      </header>
      <p className="muted">
        <Link className="inline-link" href={orderHref}>{claim.orderNumber}</Link>
        {" · "}{claim.sku}{" · "}
        <time dateTime={claim.createdAt.toISOString()}>{formatDateTime(claim.createdAt, locale)}</time>
      </p>
      <p className={styles.claimText}>{claim.description}</p>
      {claim.photos.length > 0 && (
        <ul className={styles.photoList} aria-label={tr("Фотографии рекламации")}>
          {claim.photos.map((id, index) => (
            <li key={id}>
              <a className="inline-link" href={`/api/orders/claims/attachments/${id}`} target="_blank" rel="noopener noreferrer">
                {tr("Фото")} {index + 1}
              </a>
            </li>
          ))}
        </ul>
      )}
      {claim.resolutionNotes && (
        <div className={styles.resolution}>
          <strong>{tr("Результат рассмотрения")}</strong>
          <p className={styles.claimText}>{claim.resolutionNotes}</p>
          {claim.resolvedAt && <time className="muted" dateTime={claim.resolvedAt.toISOString()}>{formatDateTime(claim.resolvedAt, locale)}</time>}
        </div>
      )}
    </>
  );
}

export function claimPageNumber(value?: string) {
  const parsed = Number(value ?? 1);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 100_000 ? parsed : 1;
}

export function OrderClaimsPager({
  page,
  hasNext,
  href,
  tr = (text) => text,
}: {
  page: number;
  hasNext: boolean;
  href: (page: number) => string;
  tr?: (text: string) => string;
}) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav className="pagination" aria-label={tr("Страницы рекламаций")}>
      {page > 1 ? <Link className="button button-secondary" href={href(page - 1)}>{tr("Назад")}</Link> : <span />}
      <span>{page}</span>
      {hasNext ? <Link className="button button-secondary" href={href(page + 1)}>{tr("Далее")}</Link> : <span />}
    </nav>
  );
}
