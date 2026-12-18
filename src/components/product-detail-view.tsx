"use client";
import { useLocale } from "@/i18n/provider";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Heart,
  MessageCircle,
  Scale,
  ShoppingCart,
} from "lucide-react";
import { ProductArt, getArtVariant } from "@/components/product-art";
import { ProductCard } from "@/components/product-card";
import { RecentlyViewedSection } from "@/components/recently-viewed-section";
import {
  recordRecentlyViewed,
  toggleCompare,
  toggleFavorite,
  useCompareIds,
  useFavoriteIds,
} from "@/components/shopper-lists";
import { whatsappInquiryHref } from "@/modules/system/public-contacts";
import { formatTJS } from "@/modules/system/money";
import type { PublicProduct } from "@/modules/catalog/types";
import { Button } from "@/components/ui";
import { flyToCart } from "./cart-flight";
import styles from "./product-detail.module.css";
interface OfferItem {
  id: string;
  priceDirams: string;
  inStock: boolean;
  minOrderQty: string;
  leadTimeDays: number;
}
interface Props {
  product: {
    id: string;
    sku: string;
    slug: string;
    nameRu: string;
    nameTg?: string | null;
    descriptionTg?: string | null;
    descriptionRu?: string | null;
    brand?: string | null;
    unit: string;
  };
  category: { id: string; slug: string; nameRu: string; nameTg?: string | null };
  attributes: { name: string; value: string }[];
  images: { id: string; fileId: string; sort: number }[];
  offers: OfferItem[];
  relatedProducts: PublicProduct[];
  documents?: ReactNode;
}
export function ProductDetailView({
  product,
  category,
  attributes,
  images,
  offers,
  relatedProducts,
  documents,
}: Props) {
  const { locale, tr } = useLocale();
  const router = useRouter();
  const reduced = useReducedMotion();
  const name = locale === "tg" ? product.nameTg?.trim() || product.nameRu : product.nameRu;
  const description =
    locale === "tg"
      ? product.descriptionTg?.trim() || product.descriptionRu
      : product.descriptionRu;
  const categoryName =
    locale === "tg" ? category.nameTg?.trim() || category.nameRu : category.nameRu;
  const visibleAttributes = attributes.filter(
    ({ name }) =>
      !["Бренд", "Единица", "Единица измерения", "Назначение", "Страна поставки"].includes(name),
  );
  const previewAttributes = visibleAttributes
    .filter(({ name }) => !/артикул|модель|штрихкод|код idh|^характеристика$/i.test(name))
    .slice(0, 3);
  const [activeTab, setActiveTab] = useState("description");
  const zoom = useRef<HTMLDialogElement>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [pending, setPending] = useState<"cart" | "checkout" | null>(null);
  const submitting = useRef(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  const topPriceRef = useRef<HTMLDivElement>(null);
  const favoriteIds = useFavoriteIds();
  const compareIds = useCompareIds();
  const isFavorite = favoriteIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  useEffect(() => {
    recordRecentlyViewed(product.id);
  }, [product.id]);
  const whatsappUrl = whatsappInquiryHref(
    `Здравствуйте! Интересует ${product.nameRu} (арт. ${product.sku})`,
  );
  const requestHref = "/catalog/request?product=" + encodeURIComponent(name);
  const offer = offers[0];
  const inStock = Boolean(offer?.inStock);
  const art = getArtVariant(category.slug, product.nameRu);
  useEffect(() => {
    const price = topPriceRef.current;
    if (!price) return;
    const bars = Array.from(
      document.querySelectorAll<HTMLElement>(".mobile-bottom-nav, .compare-bar"),
    );
    const update = () => {
      const offset = Math.max(
        0,
        ...bars.map((bar) =>
          bar.offsetHeight ? window.innerHeight - bar.getBoundingClientRect().top : 0,
        ),
      );
      price
        .closest<HTMLElement>(".product-detail-page")
        ?.style.setProperty("--buy-offset", offset + 8 + "px");
    };
    const sizes = new ResizeObserver(update);
    bars.forEach((bar) => sizes.observe(bar));
    update();
    window.addEventListener("resize", update);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setShowStickyBuy(entry.boundingClientRect.top < 0 && !entry.isIntersecting);
      },
      { rootMargin: "-60px 0px 0px" },
    );
    observer.observe(price);
    return () => {
      observer.disconnect();
      sizes.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [offer?.id, compareIds.length]);
  async function add(event: MouseEvent<HTMLButtonElement>, destination: "cart" | "checkout") {
    if (!offer || !inStock || submitting.current) return;
    if (destination === "checkout" && added) {
      router.push("/checkout");
      return;
    }
    submitting.current = true;
    const button = event.currentTarget;
    const source =
      button.closest(".product-detail")?.querySelector<HTMLElement>(".product-gallery-main") ??
      button;
    setPending(destination);
    setError("");
    setAdded(false);
    try {
      const response = await fetch("/api/public/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId: offer.id, qty: offer.minOrderQty }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Не удалось добавить товар");
      window.dispatchEvent(new Event("cartUpdated"));
      if (destination === "checkout") {
        router.push("/checkout");
      } else {
        setAdded(true);
        flyToCart(source, button);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Проверьте подключение к интернету");
    } finally {
      submitting.current = false;
      setPending(null);
    }
  }
  return (
    <div className={`product-detail-page ${styles.product}`}>
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <Link href="/">Главная</Link>
        <ChevronRight size={13} />
        <Link href="/catalog">Каталог</Link>
        <ChevronRight size={13} />
        <Link href={`/catalog?category=${encodeURIComponent(category.slug)}`}>
          {tr(categoryName)}
        </Link>
      </nav>
      <article className="product-detail">
        <header className={styles.heading}>
          <div className={styles.titleRow}>
            <h1 className="product-info-title">{name}</h1>
            {offer && (
              <div ref={topPriceRef} className={styles.topPrice}>
                <strong>{formatTJS(offer.priceDirams)}</strong>
                <span>/ {tr(product.unit)}</span>
              </div>
            )}
          </div>
          <div className={styles.identifiers}>
            {product.brand && (
              <Link href={`/catalog?brand=${encodeURIComponent(product.brand)}`}>
                {product.brand}
              </Link>
            )}
            <span>
              {tr("Арт.")} {product.sku}
            </span>
          </div>
        </header>
        <div className="product-gallery-section">
          <div className="product-gallery-main">
            <div className={styles.photoActions}>
              <button
                type="button"
                className={`product-tool-btn ${isFavorite ? "is-active" : ""}`}
                aria-pressed={isFavorite}
                onClick={() => toggleFavorite(product.id)}
              >
                <Heart size={20} aria-hidden="true" />
                <span className="sr-only">{tr(isFavorite ? "В избранном" : "В избранное")}</span>
              </button>
              <button
                type="button"
                className={`product-tool-btn ${isCompared ? "is-active" : ""}`}
                aria-pressed={isCompared}
                onClick={() => toggleCompare(product.id)}
              >
                <Scale size={20} aria-hidden="true" />
                <span className="sr-only">{tr(isCompared ? "В сравнении" : "Сравнить")}</span>
              </button>
            </div>
            {images.length > 1 && (
              <span className={styles.galleryCounter}>
                {activeImage + 1} / {images.length}
              </span>
            )}
            {images[activeImage] ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key={images[activeImage].id}
                  className={styles.galleryStage}
                  initial={reduced ? false : { opacity: 0.25, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 1 } : { opacity: 0.25 }}
                  transition={{ duration: reduced ? 0 : 0.18 }}
                >
                  <button
                    type="button"
                    className={styles.zoomTrigger}
                    onClick={() => zoom.current?.showModal()}
                    aria-label={name}
                  >
                    <Image
                      src={`/api/files/${images[activeImage].fileId}`}
                      alt={name}
                      fill
                      sizes="(max-width: 760px) 100vw, 50vw"
                      className="product-real-image"
                      priority
                    />
                  </button>
                </motion.div>
              </AnimatePresence>
            ) : (
              <ProductArt variant={art} className="gallery-main-svg" large />
            )}
          </div>
          <dialog
            className={styles.zoom}
            ref={zoom}
            onClick={() => zoom.current?.close()}
            aria-label={name}
          >
            {images[activeImage] && (
              <Image
                src={`/api/files/${images[activeImage].fileId}`}
                fill
                sizes="100vw"
                alt={name}
              />
            )}
            <button type="button" aria-label={tr("Закрыть")}>
              ×
            </button>
          </dialog>
          {images.length > 1 && (
            <div className="product-gallery-thumbs">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  className={`thumb-btn ${activeImage === index ? "is-active" : ""}`}
                  onClick={() => setActiveImage(index)}
                  aria-label={`Фото ${index + 1}`}
                  aria-pressed={activeImage === index}
                >
                  <Image src={`/api/files/${image.fileId}`} alt="" width={64} height={64} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="product-info">
          {offer ? (
            <div className="product-buy">
              <div className="product-price">
                <strong>{formatTJS(offer.priceDirams)}</strong>
                <span>/ {tr(product.unit)}</span>
                {inStock && (
                  <span className={styles.available}>
                    <Check size={15} aria-hidden="true" />
                    {tr("В наличии")}
                  </span>
                )}
              </div>
              {inStock ? (
                <div className="product-actions-row">
                  <Button
                    variant="primary"
                    className="buy-btn"
                    onClick={(event) => add(event, "checkout")}
                    loading={pending === "checkout"}
                    disabled={!!pending}
                  >
                    {tr(added ? "К оформлению" : "Купить сейчас")}
                  </Button>
                  <Button
                    variant="secondary"
                    className={styles.cartAction}
                    onClick={(event) => add(event, "cart")}
                    loading={pending === "cart"}
                    disabled={!!pending || added}
                  >
                    {added ? <Check size={18} /> : <ShoppingCart size={18} />}
                    {added ? tr("Добавлено") : tr("В корзину")}
                  </Button>
                </div>
              ) : (
                <div className={styles.request}>
                  <span>{tr("Нет в наличии")}</span>
                  <Link
                    href={requestHref}
                    prefetch={false}
                    className="button button-primary buy-btn"
                  >
                    {tr("Заявка на товар")} <ArrowRight size={18} />
                  </Link>
                </div>
              )}
              {error && (
                <p className="form-alert" role="alert">
                  {error}
                </p>
              )}
              {added && (
                <p role="status" className="sr-only">
                  Товар добавлен в корзину
                </p>
              )}
              {added && (
                <Link href="/cart" className="product-cart-link">
                  Перейти в корзину <ArrowRight size={16} />
                </Link>
              )}
            </div>
          ) : (
            <p className={styles.unavailable}>{tr("Нет в продаже")}</p>
          )}
          <div className={styles.support}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.supportLink}
            >
              <MessageCircle size={21} aria-hidden="true" />
              <strong>{tr("Спросить в WhatsApp")}</strong>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
          {previewAttributes.length > 0 && (
            <dl className={styles.previewSpecs}>
              {previewAttributes.map((attribute) => (
                <div key={attribute.name}>
                  <dt>{tr(attribute.name)}</dt>
                  <dd>{tr(attribute.value)}</dd>
                </div>
              ))}
            </dl>
          )}
          {documents}
        </div>
      </article>
      <div className={styles.informationCard}>
        <div className={styles.productTabs} role="tablist" aria-label="Информация о товаре">
          {[
            ["description", "Описание"],
            ["characteristics", "Характеристики"],
          ].map(([id, label], index) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-controls={id}
              aria-selected={activeTab === id}
              tabIndex={activeTab === id ? 0 : -1}
              onClick={() => setActiveTab(id)}
              onKeyDown={(event) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? "description"
                    : event.key === "End"
                      ? "characteristics"
                      : index === 0
                        ? "characteristics"
                        : "description";
                setActiveTab(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              <span>{label}</span>
              {activeTab === id && (
                <motion.span
                  layoutId="product-tab-line"
                  className={styles.tabIndicator}
                  transition={
                    reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38 }
                  }
                  aria-hidden="true"
                />
              )}
            </button>
          ))}
        </div>
        <div className="product-sections">
          <section
            id="description"
            role="tabpanel"
            aria-labelledby="tab-description"
            hidden={activeTab !== "description"}
            tabIndex={0}
          >
            <h2>Описание</h2>
            <p className="product-full-description">
              {description || tr("Описание не добавлено.")}
            </p>
          </section>
          <section
            id="characteristics"
            role="tabpanel"
            aria-labelledby="tab-characteristics"
            hidden={activeTab !== "characteristics"}
            tabIndex={0}
          >
            <h2>Характеристики</h2>
            <dl className="specification-list">
              <div>
                <dt>Артикул</dt>
                <dd>{product.sku}</dd>
              </div>
              <div>
                <dt>Единица измерения</dt>
                <dd>{product.unit}</dd>
              </div>
              {visibleAttributes.map((a) => (
                <div key={a.name}>
                  <dt>{tr(a.name)}</dt>
                  <dd>{tr(a.value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
      {relatedProducts.length > 0 && (
        <section className="related-products-section" id="related-products">
          <div className="section-head">
            <h2>Похожие товары</h2>
            <Link href={`/catalog?category=${category.slug}`} className="section-more">
              Все товары <ArrowRight size={16} />
            </Link>
          </div>
          <div className="product-grid product-grid-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
      <RecentlyViewedSection excludeId={product.id} standaloneShell={false} />
      <AnimatePresence>
        {offer && showStickyBuy && (
          <motion.div
            key="sticky-buy"
            className={styles.mobileStickyBuy}
            data-product-purchase=""
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className={styles.mobileStickyPrice}>
              <strong>{formatTJS(offer.priceDirams)}</strong>
              <span>/ {tr(product.unit)}</span>
            </div>
            {inStock ? (
              <Button
                variant="primary"
                className={styles.mobileStickyAction}
                onClick={(event) => add(event, added ? "checkout" : "cart")}
                loading={!!pending}
                disabled={!!pending}
              >
                {added ? tr("К оформлению") : tr("В корзину")}
              </Button>
            ) : (
              <Link
                href={requestHref}
                prefetch={false}
                className={`button button-primary ${styles.mobileStickyAction}`}
              >
                {tr("Заявка на товар")}
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
