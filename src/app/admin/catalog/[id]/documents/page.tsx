import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminProductDocuments } from "@/components/admin-product-documents";
import { Workspace } from "@/components/workspace";
import styles from "@/components/workspace-design.module.css";
import { requirePagePermission } from "@/modules/auth/page";
import { getProductDocumentManagement } from "@/modules/catalog/product-documents";

export const dynamic = "force-dynamic";

export default async function ProductDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePagePermission("catalog:manage", `/admin/catalog/${id}/documents`);
  const result = await getProductDocumentManagement(id);
  if (!result) notFound();

  return (
    <Workspace kind="admin">
      <header className={styles.pageHeading}>
        <div>
          <h1>Документы товара</h1>
          <p>{result.product.name} · {result.product.sku}</p>
        </div>
        <Link className="button button-secondary" href={`/admin/catalog?q=${encodeURIComponent(result.product.sku)}`}>
          К товару в каталоге
        </Link>
      </header>
      <AdminProductDocuments productId={id} documents={result.documents} />
    </Workspace>
  );
}
