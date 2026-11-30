import Link from "next/link";
import { formatDate } from "@/i18n";
import { productDocumentLabels } from "@/modules/catalog/product-document-types";
import { listExpiringProductDocuments } from "@/modules/catalog/product-documents";
import { Badge } from "./ui";
import styles from "./workspace-design.module.css";

const pluralRules = new Intl.PluralRules("ru");
const dayLabels = { one: "день", few: "дня", many: "дней", other: "дня", zero: "дней", two: "дня" };

export async function AdminProductDocumentExpiry({ canManage }: { canManage: boolean }) {
  const expiring = await listExpiringProductDocuments();
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>Истекает срок действия документов</h2>
      </div>
      {!expiring.length && <p className={styles.emptyText}>В ближайшие 30 дней сроки не истекают.</p>}
      <div className={styles.queue}>
        {expiring.map((document) => {
          const days = document.daysUntilExpiry;
          return (
            <div className={styles.queueRow} key={document.id}>
              <div>
                <strong>
                  {canManage ? (
                    <Link href={`/admin/catalog/${document.productId}/documents`}>{document.productName}</Link>
                  ) : document.productName}
                </strong>
                <small>
                  {productDocumentLabels[document.type]}{document.number && ` № ${document.number}`} · {document.productSku}
                </small>
              </div>
              <span>
                <Badge tone={days <= 7 ? "danger" : "warning"}>
                  {days === 0 ? "Сегодня" : `${days} ${dayLabels[pluralRules.select(days)]}`}
                </Badge>
                <small>{formatDate(document.validUntil)}</small>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
