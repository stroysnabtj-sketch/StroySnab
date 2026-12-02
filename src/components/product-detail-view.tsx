"use client";
import { useLocale } from "@/i18n/provider";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Check, ChevronRight, Minus, Plus, ShoppingCart, Truck } from "lucide-react";
import { ProductArt, getArtVariant } from "@/components/product-art";
import { ProductCard } from "@/components/product-card";
import { formatTJS } from "@/modules/system/money";
import type { PublicProduct } from "@/modules/catalog/types";
import { Button } from "@/components/ui";
import { flyToCart } from "./cart-flight";
import styles from "./product-detail.module.css";
interface OfferItem {
  id: string;
  priceDirams: string;
  stockQty: string;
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
  const [qty, setQty] = useState(offers[0]?.minOrderQty ?? "1");
  const [activeImage, setActiveImage] = useState(0);
  const [pending, setPending] = useState<"cart" | "checkout" | null>(null);
  const submitting = useRef(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const offer = offers[0];
  const available = offer ? Number(offer.stockQty) : 0;
  const min = Number(offer?.minOrderQty ?? 1);
  const amount = Number(qty);
  const inStock = available >= min;
  const art = getArtVariant(category.slug, product.nameRu);
  const validAmount = /^\d+(?:\.\d{1,3})?$/.test(qty) && amount >= min && amount <= available;
  const lineTotal =
    offer && validAmount
      ? (BigInt(offer.priceDirams) * BigInt(Math.round(amount * 1000)) + 500n) / 1000n
      : null;
  function changeQuantity(value: string) {
    setQty(value);
    setAdded(false);
    setError("");
  }
  async function add(event: MouseEvent<HTMLButtonElement>, destination: "cart" | "checkout") {
    if (!offer || !validAmount || submitting.current) return;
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
        body: JSON.stringify({ offerId: offer.id, qty }),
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
          <h1 className="product-info-title">{name}</h1>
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
            {images[activeImage] ? (
              <Image
                src={`/api/files/${images[activeImage].fileId}`}
                alt={name}
                fill
                sizes="(max-width: 760px) 100vw, 50vw"
                className="product-real-image"
                priority
              />
            ) : (
              <ProductArt variant={art} className="gallery-main-svg" large />
            )}
          </div>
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
                <span>/ {product.unit}</span>
              </div>
              <div className="product-stock-line" data-stock={inStock}>
                <span className="status-indicator" />
                {inStock ? `В наличии · ${offer.stockQty} ${product.unit}` : "Нет в наличии"}
              </div>
              {lineTotal !== null && amount !== 1 && (
                <div className={styles.lineTotal}>
                  <span>
                    За {qty} {product.unit}
                  </span>
                  <strong>{formatTJS(lineTotal)}</strong>
                </div>
              )}
              {inStock && (
                <div className="product-actions-row" data-in-stock={inStock}>
                  <div className="quantity-stepper">
                    <button
                      type="button"
                      aria-label="Уменьшить количество"
                      disabled={amount <= min}
                      onClick={() =>
                        changeQuantity(
                          String(
                            Math.max(
                              min,
                              Math.round(((Number.isFinite(amount) ? amount : min) - 1) * 1000) /
                                1000,
                            ),
                          ),
                        )
                      }
                    >
                      <Minus size={16} />
                    </button>
                    <input
                      type="number"
                      aria-label={`Количество, ${product.unit}`}
                      min={min}
                      max={available}
                      step="0.001"
                      value={qty}
                      onChange={(e) => {
                        changeQuantity(e.target.value);
                      }}
                    />
                    <button
                      type="button"
                      aria-label="Увеличить количество"
                      disabled={amount >= available}
                      onClick={() =>
                        changeQuantity(
                          String(
                            Math.min(
                              available,
                              Math.round(((Number.isFinite(amount) ? amount : min) + 1) * 1000) /
                                1000,
                            ),
                          ),
                        )
                      }
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <Button
                    variant="primary"
                    className="buy-btn"
                    onClick={(event) => add(event, "checkout")}
                    loading={pending === "checkout"}
                    disabled={!!pending || !validAmount}
                  >
                    {tr(added ? "К оформлению" : "Купить сейчас")}
                  </Button>
                </div>
              )}
              {inStock && (
                <Button
                  variant="secondary"
                  className={styles.cartAction}
                  onClick={(event) => add(event, "cart")}
                  loading={pending === "cart"}
                  disabled={!!pending || !validAmount || added}
                >
                  {added ? <Check size={18} /> : <ShoppingCart size={18} />}
                  {added ? tr("Добавлено") : tr("В корзину")}
                </Button>
              )}
              {inStock && qty && !validAmount && (
                <p className={styles.quantityHint} role="status">
                  Укажите от {min} до {offer.stockQty} {product.unit}, не более трёх знаков после
                  запятой.
                </p>
              )}
              {min > 1 && (
                <p className="muted">
                  Минимальный заказ — {offer.minOrderQty} {product.unit}
                </p>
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
              <div className="product-delivery-note">
                <Truck size={19} />
                <div>
                  <strong>Доставка или самовывоз</strong>
                  <span>Условия и стоимость — при оформлении</span>
                </div>
              </div>
            </div>
          ) : (
            <p className={styles.unavailable}>{tr("Нет в продаже")}</p>
          )}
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
              {label}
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
    </div>
  );
}
