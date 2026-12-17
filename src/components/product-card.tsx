"use client";
import styles from "./product-card.module.css";
import { useLocale } from "@/i18n/provider";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import Image from "next/image";
import { Heart, Scale, X } from "lucide-react";
import { categoryPhoto } from "@/modules/catalog/placeholder-images";
import { ProductArt, getArtVariant } from "@/components/product-art";
import { AddToCartButton } from "@/components/add-to-cart-button";
import {
  toggleCompare,
  toggleFavorite,
  useCompareIds,
  useFavoriteIds,
} from "@/components/shopper-lists";
import { formatTJS } from "@/modules/system/money";
import type { PublicProduct } from "@/modules/catalog/types";

export function ProductCard({ product, home = false }: { product: PublicProduct; home?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [preview, setPreview] = useState(false);
  const { tr, locale } = useLocale();
  const favoriteIds = useFavoriteIds();
  const compareIds = useCompareIds();
  const isFavorite = favoriteIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const name = locale === "tg" ? product.nameTg?.trim() || product.name : product.name;
  const brand = product.brand?.trim();
  const title =
    brand && name.toLowerCase().startsWith(brand.toLowerCase() + " ")
      ? name.slice(brand.length).trim() || name
      : name;
  const categoryName =
    locale === "tg" ? product.categoryNameTg?.trim() || product.categoryName : product.categoryName;
  const inStock = product.inStock;
  const requestHref = "/catalog/request?product=" + encodeURIComponent(name);
  const photo = product.imageUrl || product.imageKey;
  const image = photo || (home ? categoryPhoto(product.categorySlug, product.name) : null);
  const media = image ? (
    <Image
      src={image}
      alt={photo ? "" : tr(categoryName)}
      className={photo ? undefined : "home-category-preview"}
      fill
      sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 25vw"
    />
  ) : (
    <ProductArt
      variant={getArtVariant(product.categorySlug, product.name)}
      className="product-art-svg"
    />
  );
  return (
    <article className={`product-card ${styles.tile}`}>
      <div className="product-card-media-wrap">
        <div className="product-card-quick-actions">
          <button
            type="button"
            className={`product-quick-btn ${isFavorite ? "is-active" : ""}`}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? tr("Убрать из избранного") : tr("В избранное")}
            title={isFavorite ? tr("Убрать из избранного") : tr("В избранное")}
            onClick={() => toggleFavorite(product.id)}
          >
            <Heart className="product-favorite-heart" size={16} aria-hidden="true" />
          </button>
          {!home && (
            <button
              type="button"
              className={`product-quick-btn ${isCompared ? "is-active" : ""}`}
              aria-pressed={isCompared}
              aria-label={isCompared ? tr("Убрать из сравнения") : tr("В сравнение")}
              title={isCompared ? tr("Убрать из сравнения") : tr("В сравнение")}
              onClick={() => toggleCompare(product.id)}
            >
              <Scale size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        {home ? (
          <button
            className="product-card-image product-preview-trigger"
            type="button"
            aria-label={tr("Быстрый просмотр") + " — " + name}
            aria-haspopup="dialog"
            onClick={() => {
              setPreview(true);
              dialog.current?.showModal();
            }}
          >
            {media}
          </button>
        ) : (
          <Link href={"/product/" + product.slug} className="product-card-image" aria-label={name}>
            {media}
          </Link>
        )}
      </div>
      <div className="product-card-body">
        <div className="product-card-brand-row">
          {product.brand ? (
            <Link
              href={`/catalog?brand=${encodeURIComponent(product.brand)}`}
              className="product-card-brand"
            >
              {product.brand}
            </Link>
          ) : (
            <span className="product-card-brand">{tr(categoryName)}</span>
          )}
          {product.sku && (
            <span className="product-card-sku-inline">
              {tr("Арт.")} {product.sku}
            </span>
          )}
        </div>
        <Link href={`/product/${product.slug}`} className="product-card-title-link">
          <h3 className="product-card-title" title={name} aria-label={name}>
            {title}
          </h3>
        </Link>
        <div className="product-card-footer">
          <div className="product-card-meta-stack">
            <div className="price-container">
              {product.priceDirams !== null && (
                <div className="product-card-price-row">
                  <strong className="product-card-price">{formatTJS(product.priceDirams)}</strong>
                  <span className="product-card-unit">/ {tr(product.unit)}</span>
                </div>
              )}
            </div>
          </div>
          {inStock && product.offerId ? (
            <div className="product-card-action-bar">
              <AddToCartButton
                offerId={product.offerId}
                minOrderQty={product.minOrderQty}
                iconOnly
              />
            </div>
          ) : (
            <Link href={requestHref} prefetch={false} className={styles.request}>
              {tr("Заявка на товар")}
            </Link>
          )}
        </div>
      </div>
      {home && (
        <dialog
          ref={dialog}
          className="product-preview"
          aria-labelledby={headingId}
          onClose={() => setPreview(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          {preview && (
            <div className="product-preview-content">
              <button
                type="button"
                className="product-preview-close"
                aria-label={tr("Закрыть")}
                onClick={() => dialog.current?.close()}
              >
                <X aria-hidden="true" />
              </button>
              {image && (
                <div className="product-preview-image">
                  <Image src={image} alt="" fill sizes="(max-width: 600px) 85vw, 460px" />
                </div>
              )}
              <h2 id={headingId}>{name}</h2>
              <p>
                {tr(categoryName)} · {tr("Арт.")} {product.sku}
              </p>
              {product.priceDirams !== null && (
                <strong>
                  {formatTJS(product.priceDirams)} / {tr(product.unit)}
                </strong>
              )}
              <div className="product-preview-actions">
                <button
                  type="button"
                  className="button"
                  aria-pressed={isCompared}
                  aria-label={isCompared ? tr("Убрать из сравнения") : tr("В сравнение")}
                  title={isCompared ? tr("Убрать из сравнения") : tr("В сравнение")}
                  onClick={() => toggleCompare(product.id)}
                >
                  <Scale size={16} aria-hidden="true" />
                  {isCompared ? tr("Убрать из сравнения") : tr("В сравнение")}
                </button>
                {inStock && product.offerId ? (
                  <AddToCartButton offerId={product.offerId} minOrderQty={product.minOrderQty} />
                ) : (
                  <Link href={requestHref} prefetch={false} className="button button-primary">
                    {tr("Заявка на товар")}
                  </Link>
                )}
                <Link
                  className="button"
                  href={"/product/" + product.slug}
                  onClick={() => dialog.current?.close()}
                >
                  {tr("Смотреть товар")}
                </Link>
              </div>
            </div>
          )}
        </dialog>
      )}
    </article>
  );
}
