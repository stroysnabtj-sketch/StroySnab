"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Heart, Trash2 } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import type { PublicProduct } from "@/modules/catalog/types";
import { ProductCard } from "./product-card";
import { clearFavorites, useFavoriteIds } from "./shopper-lists";

export function FavoritesView() {
  const { tr } = useLocale();
  const favoriteIds = useFavoriteIds();
  const idsKey = favoriteIds.slice(0, 24).join(",");
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!idsKey) {
      setItems([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/public/catalog/products?ids=${encodeURIComponent(idsKey)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: PublicProduct[] }) => {
        if (!controller.signal.aborted) setItems(data.items ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [idsKey]);

  return (
    <main className="shell shopper-list-page">
      <header className="shopper-list-head">
        <div>
          <h1>{tr("Избранное")}</h1>
          {favoriteIds.length > 0 && (
            <p className="muted">
              {tr("Сохранено товаров")}: {favoriteIds.length}
            </p>
          )}
        </div>
        {favoriteIds.length > 0 && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => clearFavorites()}
          >
            <Trash2 size={16} aria-hidden="true" /> {tr("Очистить список")}
          </button>
        )}
      </header>

      {!favoriteIds.length ? (
        <div className="empty">
          <Heart size={28} aria-hidden="true" className="muted" style={{ marginBottom: 12 }} />
          <h3>{tr("В избранном пока нет товаров")}</h3>
          <p>{tr("Нажмите на значок сердечка на карточке товара, чтобы сохранить его здесь.")}</p>
          <div style={{ marginTop: 20 }}>
            <Link href="/catalog" className="button button-primary">
              {tr("Перейти в каталог")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : loading && !items.length ? (
        <div className="product-grid product-grid-4" aria-busy="true">
          {favoriteIds.slice(0, 4).map((id) => (
            <div key={id} className="skeleton" style={{ minHeight: 320, borderRadius: 12 }} />
          ))}
        </div>
      ) : (
        <div className="product-grid product-grid-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}
