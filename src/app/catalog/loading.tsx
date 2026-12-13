import { getTranslator } from "@/i18n/server";

export default async function CatalogLoading() {
  const tr = await getTranslator();
  return (
    <div className="shell" role="status" aria-label={tr("Загрузка каталога")}>
      <div className="catalog-skeleton" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => <span key={index} />)}
      </div>
    </div>
  );
}
