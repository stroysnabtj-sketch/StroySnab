"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Scale, Trash2, X } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import type { PublicProductWithAttributes } from "@/modules/catalog/service";
import { formatTJS } from "@/modules/system/money";
import { AddToCartButton } from "./add-to-cart-button";
import { ProductArt, getArtVariant } from "./product-art";
import { clearCompare, removeFromCompare, useCompareIds } from "./shopper-lists";

export function CompareView() {
  const { tr, locale } = useLocale();
  const compareIds = useCompareIds();
  const idsKey = compareIds.slice(0, 4).join(",");
  const [items, setItems] = useState<PublicProductWithAttributes[]>([]);
  const [loading, setLoading] = useState(false);
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  useEffect(() => {
    if (!idsKey) {
      setItems([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/public/catalog/products?ids=${encodeURIComponent(idsKey)}&attributes=1`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: PublicProductWithAttributes[] }) => {
        if (!controller.signal.aborted) setItems(data.items ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [idsKey]);

  const specRows = useMemo(() => {
    const names: string[] = [];
    const seen = new Set<string>();
    for (const item of items) {
      for (const attr of item.allAttributes ?? item.keyAttributes ?? []) {
        if (!seen.has(attr.name)) {
          seen.add(attr.name);
          names.push(attr.name);
        }
      }
    }
    return names
      .map((specName) => {
        const values = items.map((item) => {
          const match = (item.allAttributes ?? item.keyAttributes ?? []).find(
            (a) => a.name === specName,
          );
          return match?.value ?? "—";
        });
        const unique = new Set(values);
        return { name: specName, values, differs: items.length > 1 && unique.size > 1 };
      })
      .filter((row) => !onlyDifferences || row.differs);
  }, [items, onlyDifferences]);

  return (
    <main className="shell shopper-list-page">
      <header className="shopper-list-head">
        <div>
          <h1>{tr("Сравнение товаров")}</h1>
          {compareIds.length > 0 && (
            <p className="muted">
              {tr("В сравнении")}: {compareIds.length} / 4
            </p>
          )}
        </div>
        {compareIds.length > 0 && (
          <div className="compare-controls">
            {items.length > 1 && (
              <label className="checkbox compare-diff-toggle">
                <input
                  type="checkbox"
                  checked={onlyDifferences}
                  onChange={(e) => setOnlyDifferences(e.target.checked)}
                />
                <span>{tr("Только различающиеся")}</span>
              </label>
            )}
            <button
              type="button"
              className="button button-secondary"
              onClick={() => clearCompare()}
            >
              <Trash2 size={16} aria-hidden="true" /> {tr("Очистить")}
            </button>
          </div>
        )}
      </header>

      {!compareIds.length ? (
        <div className="empty">
          <Scale size={28} aria-hidden="true" className="muted" style={{ marginBottom: 12 }} />
          <h3>{tr("В списке сравнения пока нет товаров")}</h3>
          <p>{tr("Добавьте до 4 товаров из каталога, чтобы сравнить их цены и характеристики.")}</p>
          <div style={{ marginTop: 20 }}>
            <Link href="/catalog" className="button button-primary">
              {tr("Перейти в каталог")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : loading && !items.length ? (
        <div className="skeleton" style={{ minHeight: 360, borderRadius: 12 }} aria-busy="true" />
      ) : (
        <div className="compare-table-wrap" tabIndex={0} role="region" aria-label={tr("Таблица сравнения")}>
          <table className="compare-table">
            <thead>
              <tr>
                <th className="compare-label-col">{tr("Товар")}</th>
                {items.map((product) => {
                  const name =
                    locale === "tg" ? product.nameTg?.trim() || product.name : product.name;
                  const inStock = Number(product.stockQty) >= Number(product.minOrderQty);
                  const image = product.imageUrl || product.imageKey;
                  return (
                    <th key={product.id} className="compare-product-col">
                      <div className="compare-product-head">
                        <button
                          type="button"
                          className="compare-remove-btn"
                          onClick={() => removeFromCompare(product.id)}
                          aria-label={`${tr("Убрать из сравнения")}: ${name}`}
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                        <Link href={`/product/${product.slug}`} className="compare-product-thumb">
                          {image ? (
                            <Image src={image} alt={name} fill sizes="180px" />
                          ) : (
                            <ProductArt
                              variant={getArtVariant(product.categorySlug, product.name)}
                              className="compare-art-svg"
                            />
                          )}
                        </Link>
                        <Link href={`/product/${product.slug}`} className="compare-product-title">
                          {name}
                        </Link>
                        <span className="compare-product-sku">
                          {tr("Арт.")} {product.sku}
                        </span>
                        <div className="compare-product-price">
                          {product.priceDirams !== null
                            ? formatTJS(product.priceDirams)
                            : tr("Нет в продаже")}
                        </div>
                        {inStock && product.offerId ? (
                          <div className="compare-product-cart">
                            <AddToCartButton
                              offerId={product.offerId}
                              minOrderQty={product.minOrderQty}
                            />
                          </div>
                        ) : (
                          <span className="muted" style={{ fontSize: 12 }}>
                            {tr("Нет в наличии")}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="compare-label-col">{tr("Раздел")}</td>
                {items.map((product) => (
                  <td key={product.id}>
                    {locale === "tg"
                      ? product.categoryNameTg?.trim() || product.categoryName
                      : product.categoryName}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="compare-label-col">{tr("Единица измерения")}</td>
                {items.map((product) => (
                  <td key={product.id}>{tr(product.unit)}</td>
                ))}
              </tr>
              {specRows.map((row) => (
                <tr key={row.name} data-diff={row.differs || undefined}>
                  <td className="compare-label-col">{tr(row.name)}</td>
                  {row.values.map((val, idx) => (
                    <td key={`${items[idx].id}-${row.name}`}>{tr(val)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
