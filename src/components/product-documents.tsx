import { FileCheck } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { optionalUser } from "@/modules/auth/session";
import { productDocumentLabels } from "@/modules/catalog/product-document-types";
import { listPublicProductDocuments } from "@/modules/catalog/product-documents";
import styles from "./product-detail.module.css";

const tgLabels = {
  certificate: "Сертификати мутобиқат",
  quality_passport: "Шиносномаи сифат",
  technical: "Шартҳои техникӣ",
};

export async function ProductDocuments({ productId, slug }: { productId: string; slug: string }) {
  const documents = await listPublicProductDocuments(productId);
  if (!documents.length) return null;
  const [user, locale] = await Promise.all([optionalUser(), getLocale()]);
  const tg = locale === "tg";
  const labels = tg ? tgLabels : productDocumentLabels;
  return (
    <section className={styles.documents} aria-labelledby="product-documents-heading">
      <h2 id="product-documents-heading">{tg ? "Ҳуҷҷатҳои маҳсулот" : "Документы товара"}</h2>
      <ul>
        {documents.map((document) => {
          const title = `${labels[document.type]}${document.number ? ` № ${document.number}` : ""}`;
          const details = [
            document.certifyingBody,
            document.validUntil && `${tg ? "Эътибор то" : "Действует до"} ${formatDate(document.validUntil, locale)}`,
          ].filter(Boolean).join(" · ");
          return (
            <li key={document.id}>
              <FileCheck size={18} aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                {details && <small>{details}</small>}
              </div>
              {user && (
                <a href={`/api/catalog/products/${productId}/documents/${document.id}`} aria-label={`${tg ? "Боргирӣ" : "Скачать"} — ${title}`}>
                  {tg ? "Боргирӣ" : "Скачать"}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {!user && (
        <Link href={`/auth/login?next=${encodeURIComponent(`/product/${slug}`)}`}>
          {tg ? "Барои боргирӣ ворид шавед" : "Войти, чтобы скачать"}
        </Link>
      )}
    </section>
  );
}
