"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/i18n/provider";
import type { PublicProduct } from "@/modules/catalog/types";
import { ProductCard } from "./product-card";
import { useRecentIds } from "./shopper-lists";

export function RecentlyViewedSection({
  excludeId,
  limit = 4,
  standaloneShell = true,
}: {
  excludeId?: string;
  limit?: number;
  standaloneShell?: boolean;
}) {
  const { tr } = useLocale();
  const recentIds = useRecentIds();
  const filteredKey = recentIds
    .filter((id) => id !== excludeId)
    .slice(0, limit)
    .join(",");
  const [items, setItems] = useState<PublicProduct[]>([]);

  useEffect(() => {
    if (!filteredKey) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/public/catalog/products?ids=${encodeURIComponent(filteredKey)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: PublicProduct[] }) => {
        if (!controller.signal.aborted) setItems(data.items ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [filteredKey]);

  if (!items.length) return null;

  return (
    <section
      className={`${standaloneShell ? "shell " : ""}home-products-section recently-viewed-section`}
    >
      <div className="section-head">
        <h2>{tr("Недавно просмотренные")}</h2>
      </div>
      <div className="product-grid product-grid-4">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
