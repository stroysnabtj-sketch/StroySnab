"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Scale, Trash2, X } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import type { PublicProductWithAttributes } from "@/modules/catalog/service";
import { formatTJS } from "@/modules/system/money";
import { AddToCartButton } from "./add-to-cart-button";
import { ProductArt, getArtVariant } from "./product-art";
import { clearCompare, removeFromCompare, useCompareIds } from "./shopper-lists";

export function CompareView() {
  const { tr, locale } = useLocale();
  const reduced = useReducedMotion();
  const compareIds = useCompareIds();
  const idsKey = compareIds.slice(0, 4).join(",");
  const [items, setItems] = useState<PublicProductWithAttributes[]>([]);
  const [loading, setLoading] = useState(false);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(1);
  const [cardsScrolledPast, setCardsScrolledPast] = useState(false);
  const mobileCardsRef = useRef<HTMLDivElement>(null);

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
    const baseRows = [
      {
        name: "Раздел",
        values: items.map((product) =>
          locale === "tg"
            ? product.categoryNameTg?.trim() || product.categoryName
            : product.categoryName,
        ),
      },
      {
        name: "Единица измерения",
        values: items.map((product) => product.unit),
      },
      ...names.map((specName) => ({
        name: specName,
        values: items.map((item) => {
          const match = (item.allAttributes ?? item.keyAttributes ?? []).find(
            (a) => a.name === specName,
          );
          return match?.value ?? "—";
        }),
      })),
    ];

    return baseRows
      .map((row) => ({
        ...row,
        differs: items.length > 1 && new Set(row.values).size > 1,
      }))
      .filter((row) => !onlyDifferences || row.differs);
  }, [items, locale, onlyDifferences]);

  const showAddSlot = items.length > 0 && items.length < 4;
  const safeLeft = items.length ? Math.min(leftIdx, items.length - 1) : 0;
  const defaultRight = items.length > 1 ? (safeLeft === 1 ? 0 : 1) : 0;
  const safeRight =
    items.length > 1
      ? rightIdx < items.length && rightIdx !== safeLeft
        ? rightIdx
        : defaultRight
      : 1;
  const stickyVisible = items.length >= 2 && cardsScrolledPast;

  useEffect(() => {
    const target = mobileCardsRef.current;
    if (!target || items.length < 2 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setCardsScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 80);
      },
      { threshold: 0.05 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [items.length]);

  function cycleSlot(slot: "left" | "right", dir: -1 | 1) {
    if (items.length <= 2) return;
    const current = slot === "left" ? safeLeft : safeRight;
    const other = slot === "left" ? safeRight : safeLeft;
    let next = (current + dir + items.length) % items.length;
    if (next === other) {
      next = (next + dir + items.length) % items.length;
    }
    if (slot === "left") setLeftIdx(next);
    else setRightIdx(next);
  }

  return (
    <main className="shell shopper-list-page">
      <header className="shopper-list-head">
        <div>
          <h1>{tr("Сравнение товаров")}</h1>
          {compareIds.length > 0 && (
            <p className="muted">
              {tr("В сравнении")}: <strong>{compareIds.length}</strong> / 4
            </p>
          )}
        </div>
        {compareIds.length > 0 && (
          <div className="compare-controls">
            {items.length > 1 && (
              <div className="compare-mode-switch" role="group" aria-label={tr("Режим показа характеристик")}>
                <button
                  type="button"
                  className={!onlyDifferences ? "is-active" : undefined}
                  aria-pressed={!onlyDifferences}
                  onClick={() => setOnlyDifferences(false)}
                >
                  {!onlyDifferences && (
                    <motion.span
                      layoutId="compare-mode-pill"
                      className="compare-mode-pill"
                      transition={
                        reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38 }
                      }
                      aria-hidden="true"
                    />
                  )}
                  <span>{tr("Все характеристики")}</span>
                </button>
                <button
                  type="button"
                  className={onlyDifferences ? "is-active" : undefined}
                  aria-pressed={onlyDifferences}
                  onClick={() => setOnlyDifferences(true)}
                >
                  {onlyDifferences && (
                    <motion.span
                      layoutId="compare-mode-pill"
                      className="compare-mode-pill"
                      transition={
                        reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38 }
                      }
                      aria-hidden="true"
                    />
                  )}
                  <span>{tr("Только отличия")}</span>
                </button>
              </div>
            )}
            <button
              type="button"
              className="button button-secondary compare-clear-btn"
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
        <>
          <div
            className="compare-table-wrap"
            tabIndex={0}
            role="region"
            aria-label={tr("Таблица сравнения")}
          >
            <table className="compare-table">
              <thead>
                <tr>
                  <th className="compare-label-col compare-corner-cell">
                    <div className="compare-corner-inner">
                      <span className="compare-corner-title">{tr("Характеристики")}</span>
                      {items.length > 1 && (
                        <span className="compare-corner-hint">
                          {tr("Отличающиеся строки выделены цветом")}
                        </span>
                      )}
                    </div>
                  </th>
                  {items.map((product) => {
                    const name =
                      locale === "tg" ? product.nameTg?.trim() || product.name : product.name;
                    const inStock = Number(product.stockQty) >= Number(product.minOrderQty);
                    const image = product.imageUrl || product.imageKey;
                    return (
                      <th key={product.id} className="compare-product-col">
                        <div className="compare-product-head">
                          <div className="compare-product-thumb-wrap">
                            <Link href={`/product/${product.slug}`} className="compare-product-thumb">
                              {image ? (
                                <Image src={image} alt={name} fill sizes="260px" />
                              ) : (
                                <ProductArt
                                  variant={getArtVariant(product.categorySlug, product.name)}
                                  className="compare-art-img"
                                />
                              )}
                            </Link>
                            <button
                              type="button"
                              className="compare-remove-btn"
                              onClick={() => removeFromCompare(product.id)}
                              aria-label={`${tr("Убрать из сравнения")}: ${name}`}
                              title={tr("Убрать из сравнения")}
                            >
                              <X size={16} aria-hidden="true" />
                            </button>
                          </div>
                          <div className="compare-product-meta">
                            <span className="compare-product-sku">
                              {tr("Арт.")} {product.sku}
                            </span>
                            <Link href={`/product/${product.slug}`} className="compare-product-title">
                              {name}
                            </Link>
                          </div>
                          <div className="compare-product-buy">
                            <div className="compare-product-price-row">
                              <strong className="compare-product-price">
                                {product.priceDirams !== null
                                  ? formatTJS(product.priceDirams)
                                  : tr("Нет в продаже")}
                              </strong>
                              {product.priceDirams !== null && (
                                <span className="compare-product-unit">/ {tr(product.unit)}</span>
                              )}
                            </div>
                            <div className="product-card-status" data-stock={inStock}>
                              <span className="status-indicator" />
                              <span>{inStock ? tr("В наличии") : tr("Нет в продаже")}</span>
                            </div>
                            {inStock && product.offerId ? (
                              <div className="compare-product-cart">
                                <AddToCartButton
                                  offerId={product.offerId}
                                  minOrderQty={product.minOrderQty}
                                />
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </th>
                    );
                  })}
                  {showAddSlot && (
                    <th className="compare-add-col">
                      <Link href="/catalog" className="compare-add-card">
                        <span className="compare-add-icon" aria-hidden="true">
                          <Plus size={20} />
                        </span>
                        <strong>{tr("Добавить товар")}</strong>
                        <span>{tr("Выбрать модель из каталога для сравнения")}</span>
                      </Link>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {specRows.length > 0 ? (
                  specRows.map((row) => (
                    <tr key={row.name} data-diff={row.differs || undefined}>
                      <td className="compare-label-col">{tr(row.name)}</td>
                      {row.values.map((val, idx) => (
                        <td key={`${items[idx].id}-${row.name}`} className="compare-value-cell">
                          {tr(val)}
                        </td>
                      ))}
                      {showAddSlot && <td className="compare-add-cell" />}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={items.length + 1 + (showAddSlot ? 1 : 0)} className="compare-no-diff">
                      {tr("Все отображаемые характеристики у выбранных товаров совпадают.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="compare-mobile" aria-label={tr("Мобильное сравнение")}>
            {items.length >= 2 && (
              <div className="compare-mobile-sticky" data-visible={stickyVisible || undefined}>
                {[safeLeft, safeRight].map((idx, colIndex) => {
                  const product = items[idx];
                  if (!product) return null;
                  const name =
                    locale === "tg" ? product.nameTg?.trim() || product.name : product.name;
                  const image = product.imageUrl || product.imageKey;
                  return (
                    <Link
                      key={`sticky-${colIndex}-${product.id}`}
                      href={`/product/${product.slug}`}
                      className="compare-mobile-sticky-item"
                    >
                      <span className="compare-mobile-sticky-thumb">
                        {image ? (
                          <Image src={image} alt="" fill sizes="40px" />
                        ) : (
                          <ProductArt
                            variant={getArtVariant(product.categorySlug, product.name)}
                            className="compare-art-img"
                          />
                        )}
                      </span>
                      <span className="compare-mobile-sticky-info">
                        <strong>{name}</strong>
                        <span>
                          {product.priceDirams !== null
                            ? formatTJS(product.priceDirams)
                            : tr("Нет в продаже")}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}

            <div className="compare-mobile-sheet">
              <div className="compare-mobile-cards" ref={mobileCardsRef}>
                {(
                  [
                    { side: "left" as const, idx: safeLeft },
                    ...(items.length >= 2 ? [{ side: "right" as const, idx: safeRight }] : []),
                  ] as const
                ).map(({ side, idx }) => {
                  const product = items[idx];
                  if (!product) return null;
                  const name =
                    locale === "tg" ? product.nameTg?.trim() || product.name : product.name;
                  const inStock = Number(product.stockQty) >= Number(product.minOrderQty);
                  const image = product.imageUrl || product.imageKey;
                  return (
                    <article key={`mobile-${side}-${product.id}`} className="compare-mobile-card">
                      {items.length >= 3 && (
                        <div className="compare-slot-switcher">
                          <button
                            type="button"
                            onClick={() => cycleSlot(side, -1)}
                            aria-label={tr("Предыдущий товар")}
                          >
                            <ChevronLeft size={15} aria-hidden="true" />
                          </button>
                          <span>
                            {idx + 1} / {items.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => cycleSlot(side, 1)}
                            aria-label={tr("Следующий товар")}
                          >
                            <ChevronRight size={15} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <motion.div
                        key={product.id}
                        className="compare-mobile-card-body"
                        initial={reduced ? false : { opacity: 0.35, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: reduced ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="compare-product-thumb-wrap">
                          <Link href={`/product/${product.slug}`} className="compare-mobile-thumb">
                            {image ? (
                              <Image src={image} alt={name} fill sizes="180px" />
                            ) : (
                              <ProductArt
                                variant={getArtVariant(product.categorySlug, product.name)}
                                className="compare-art-img"
                              />
                            )}
                          </Link>
                          <button
                            type="button"
                            className="compare-remove-btn"
                            onClick={() => removeFromCompare(product.id)}
                            aria-label={`${tr("Убрать из сравнения")}: ${name}`}
                            title={tr("Убрать из сравнения")}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="compare-mobile-meta">
                          <span className="compare-product-sku">{product.sku}</span>
                          <Link href={`/product/${product.slug}`} className="compare-mobile-title">
                            {name}
                          </Link>
                        </div>
                        <div className="compare-mobile-buy">
                          <div className="compare-product-price-row">
                            <strong className="compare-mobile-price">
                              {product.priceDirams !== null
                                ? formatTJS(product.priceDirams)
                                : tr("Нет в продаже")}
                            </strong>
                            {product.priceDirams !== null && (
                              <span className="compare-product-unit">/ {tr(product.unit)}</span>
                            )}
                          </div>
                          <div className="product-card-status" data-stock={inStock}>
                            <span className="status-indicator" />
                            <span>{inStock ? tr("В наличии") : tr("Нет в продаже")}</span>
                          </div>
                          {inStock && product.offerId ? (
                            <div className="compare-product-cart">
                              <AddToCartButton
                                offerId={product.offerId}
                                minOrderQty={product.minOrderQty}
                              />
                            </div>
                          ) : null}
                        </div>
                      </motion.div>
                    </article>
                  );
                })}

                {items.length === 1 && (
                  <Link href="/catalog" className="compare-add-card compare-mobile-add-card">
                    <span className="compare-add-icon" aria-hidden="true">
                      <Plus size={18} />
                    </span>
                    <strong>{tr("Добавить товар")}</strong>
                    <span>{tr("Выбрать модель для сравнения")}</span>
                  </Link>
                )}
              </div>

              {specRows.length > 0 ? (
                <div className="compare-mobile-specs">
                  {specRows.map((row) => (
                    <div
                      key={`m-${row.name}`}
                      className="compare-mobile-spec-row"
                      data-diff={row.differs || undefined}
                    >
                      <div className="compare-mobile-spec-cell">
                        <span className="compare-mobile-spec-name">{tr(row.name)}</span>
                        <strong className="compare-mobile-spec-value">
                          {tr(row.values[safeLeft] ?? "—")}
                        </strong>
                      </div>
                      <div className="compare-mobile-spec-cell">
                        <span className="compare-mobile-spec-name">{tr(row.name)}</span>
                        <strong className="compare-mobile-spec-value">
                          {items.length >= 2 ? tr(row.values[safeRight] ?? "—") : "—"}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="compare-mobile-specs">
                  <div className="compare-no-diff">
                    {tr("Все отображаемые характеристики у выбранных товаров совпадают.")}
                  </div>
                </div>
              )}
            </div>

            {showAddSlot && items.length >= 2 && (
              <Link href="/catalog" className="compare-mobile-add-bar">
                <Plus size={15} aria-hidden="true" />
                {tr("Добавить товар")} ({items.length}/4)
              </Link>
            )}
          </div>
        </>
      )}
    </main>
  );
}
