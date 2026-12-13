import fs from "node:fs";
import path from "node:path";
import { getTranslator } from "@/i18n/server";
import { headers } from "next/headers";
import Link from "next/link";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { ArrowRight, FileSpreadsheet, Headphones, ShieldCheck, Truck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CategoryTile } from "@/components/category-tile";
import { ProductCard } from "@/components/product-card";
import { ProductReveal } from "@/components/reveal";
import { RecentlyViewedSection } from "@/components/recently-viewed-section";
import { getPublicProduct, listCatalog, listCategories } from "@/modules/catalog/service";
import type { PublicProduct } from "@/modules/catalog/types";
import { getHomeCollections } from "@/modules/merchandising/service";
import { getHomeContent } from "@/modules/merchandising/home-content-service";
import { publicContacts } from "@/modules/system/public-contacts";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { HomeCardGrid } from "@/components/home-card-grid";
import { HomeAdvertising } from "@/components/home-advertising";
import { HomeHeroShowcase, type HeroShowcaseSlide } from "@/components/home-hero-showcase";

import { CATEGORIES_TREE } from "@/modules/catalog/categories-data";
import "./home-mobile.css";
import "./home-hero.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "Stroysnab.tj — стройматериалы и инструмент в Таджикистане",
    description:
      "Строительные материалы и инструмент JCTOP с единым заказом и доставкой по Таджикистану.",
    url: "/",
    siteName: "Stroysnab.tj",
    type: "website",
  },
};

function toHeroCutoutUrl(
  src: string | null | undefined,
  categorySlug?: string | null,
): string | null {
  if (src) {
    const prodMatch = /^\/api\/files\/([a-f0-9-]{36})$/i.exec(src);
    if (prodMatch) return `/api/public/cutout/files/${prodMatch[1]}`;
    const homeMatch = /^\/api\/home-images\/([a-f0-9-]{36})$/i.exec(src);
    if (homeMatch) return `/api/public/cutout/home/${homeMatch[1]}`;
    return src;
  }
  if (categorySlug && /^[a-z0-9-]{2,80}$/.test(categorySlug)) {
    const coverFile = path.join(
      process.cwd(),
      "public",
      "images",
      "category-covers",
      `${categorySlug}.webp`,
    );
    if (fs.existsSync(coverFile)) {
      return `/api/public/cutout/covers/${categorySlug}`;
    }
  }
  return null;
}

const HERO_SLOGANS: Array<{ slogan: string; lead: string }> = [
  {
    slogan: "Строим то,\nчто стоит\nнадолго.",
    lead: "Проверенные стройматериалы и инструмент с единой доставкой на ваш объект.",
  },
  {
    slogan: "Мощность\nв каждом\nдвижении.",
    lead: "Профессиональный инструмент и оснастка для мастеров, бригад и объектов.",
  },
  {
    slogan: "Выгодные\nцены для\nвашей стройки.",
    lead: "Акции, новинки и специальные предложения напрямую от поставщиков.",
  },
  {
    slogan: "От фундамента\nдо чистовой\nотделки.",
    lead: "Соберём весь список материалов в один заказ и привезём точно в срок.",
  },
  {
    slogan: "Качество,\nкоторому\nдоверяют.",
    lead: "Сертифицированные смеси, покрытия и расходники в одном каталоге.",
  },
];

const getBaseCatalog = unstable_cache(
  () =>
    Promise.all([
      listCatalog({ inStock: true, pageSize: 8, diverse: true }).then((catalog) =>
        catalog.items.length ? catalog : listCatalog({ pageSize: 8, diverse: true }),
      ),
      listCategories(),
    ]),
  ["storefront-home-base-v3"],
  { revalidate: 30 },
);

export default async function HomePage() {
  await connection();
  const tr = await getTranslator();
  const [[catalog, categories], collections, content] = await Promise.all([
    getBaseCatalog(),
    getHomeCollections(),
    getHomeContent(),
  ]);

  const roots = categories.filter((category) => !category.parentId && category.isActive === "true");
  const canonicalRoots = CATEGORIES_TREE.map((node) =>
    roots.find((category) => category.slug === node.slug),
  ).filter((row): row is (typeof roots)[number] => Boolean(row));
  const featuredRoots = canonicalRoots.length === CATEGORIES_TREE.length ? canonicalRoots : roots;
  const productsWithPhotos = catalog.items.filter((product) => product.imageUrl || product.imageKey);
  const productsWithoutPhotos = catalog.items.filter((product) => !product.imageUrl && !product.imageKey);
  const homeProducts = [...productsWithPhotos, ...productsWithoutPhotos];
  const featuredProducts = homeProducts.slice(0, 4);
  const moreProducts = homeProducts.slice(4);

  // Build admin-driven hero slides from:
  // 1) Active admin ad placements (content.ads)
  // 2) Admin "Акции" (collections.sale) & "Новинки" (collections.new) interleaved
  // 3) Fallback to top catalog items with images if admin collections are empty
  const heroSlides: HeroShowcaseSlide[] = [];
  const seenSlugs = new Set<string>();

  const pickEditorial = (index: number) => {
    if (index === 0 && content.hero.title.trim()) {
      return {
        slogan: content.hero.title.trim(),
        lead: content.hero.subtitle.trim() || HERO_SLOGANS[0].lead,
      };
    }
    return HERO_SLOGANS[index % HERO_SLOGANS.length];
  };

  for (const ad of content.ads.filter((item) => item.active)) {
    const slug = ad.href.split("/").pop();
    if (!slug || seenSlugs.has(slug)) continue;
    const detail = await getPublicProduct(slug, false);
    const offer = detail?.offers[0];
    if (!detail || !offer) continue;
    seenSlugs.add(slug);
    const rawImg =
      ad.image || (detail.images[0] ? `/api/files/${detail.images[0].fileId}` : null);
    const editorial = pickEditorial(heroSlides.length);
    heroSlides.push({
      id: `ad-${ad.id}`,
      kind: "ad",
      slogan: ad.title.trim() || editorial.slogan,
      lead: editorial.lead,
      name: detail.product.nameRu,
      categoryName: detail.category.nameRu,
      categorySlug: detail.category.slug,
      brand: detail.product.brand,
      priceDirams: offer.priceDirams,
      unit: detail.product.unit,
      href: `/product/${detail.product.slug}`,
      ctaLabel: ad.buttonLabel || content.hero.primaryLabel || "Перейти в каталог",
      imageUrl: toHeroCutoutUrl(rawImg, detail.category.slug),
      offerId: offer.id,
      minOrderQty: offer.minOrderQty,
    });
  }

  const maxPromoLen = Math.max(collections.sale.length, collections.new.length);
  for (let i = 0; i < maxPromoLen && heroSlides.length < 5; i++) {
    const pair: Array<{ kind: "sale" | "new"; item?: PublicProduct }> = [
      { kind: "sale", item: collections.sale[i] },
      { kind: "new", item: collections.new[i] },
    ];
    for (const entry of pair) {
      if (!entry.item || heroSlides.length >= 5) continue;
      if (seenSlugs.has(entry.item.slug)) continue;
      seenSlugs.add(entry.item.slug);
      const editorial = pickEditorial(heroSlides.length);
      heroSlides.push({
        id: `${entry.kind}-${entry.item.id}`,
        kind: entry.kind,
        slogan: editorial.slogan,
        lead: editorial.lead,
        name: entry.item.name,
        categoryName: entry.item.categoryName,
        categorySlug: entry.item.categorySlug,
        brand: entry.item.brand,
        priceDirams: entry.item.priceDirams,
        unit: entry.item.unit,
        href: `/product/${entry.item.slug}`,
        ctaLabel: "Смотреть товар",
        imageUrl: toHeroCutoutUrl(entry.item.imageUrl, entry.item.categorySlug),
        offerId: entry.item.offerId,
        minOrderQty: entry.item.minOrderQty,
      });
    }
  }

  if (heroSlides.length === 0) {
    const candidates = [
      ...catalog.items.filter((item) => Boolean(item.imageUrl)),
      ...catalog.items.filter((item) => !item.imageUrl),
    ];
    // Lead the automatic showcase with materials, then show tools. Curated ads stay first.
    const materials = new Set([
      "floor-compounds", "tile-adhesives", "plasters-putties", "primers",
      "grouts-sealants", "waterproofing", "facade-coatings", "eps-insulation",
    ]);
    const first = candidates.findIndex((item) => materials.has(item.categorySlug));
    if (first > 0) candidates.unshift(...candidates.splice(first, 1));
    candidates.slice(0, 4).forEach((item, idx) => {
      if (seenSlugs.has(item.slug)) return;
      seenSlugs.add(item.slug);
      const editorial = pickEditorial(heroSlides.length);
      heroSlides.push({
        id: `featured-${item.id}`,
        kind: idx % 2 === 0 ? "new" : "sale",
        slogan: editorial.slogan,
        lead: editorial.lead,
        name: item.name,
        categoryName: item.categoryName,
        categorySlug: item.categorySlug,
        brand: item.brand,
        priceDirams: item.priceDirams,
        unit: item.unit,
        href: `/product/${item.slug}`,
        ctaLabel: "Смотреть товар",
        imageUrl: idx === 0 && materials.has(item.categorySlug)
          ? "/images/editorial/home-mortar-studio.webp"
          : toHeroCutoutUrl(item.imageUrl, item.categorySlug),
        offerId: Number(item.stockQty) >= Number(item.minOrderQty) ? item.offerId : null,
        minOrderQty: item.minOrderQty,
      });
    });
  }

  return (
    <>
      <SiteHeader className="home-site-header" />
      <main className="storefront-home">
        <section className="shell home-hero-wrap" aria-label={tr("Новинки и акции")}>
          <HomeHeroShowcase slides={heroSlides} />
        </section>

        {featuredProducts.length > 0 && (
          <section className="shell home-products-section home-featured-top">
            <div className="section-head">
              <h2>{tr("Популярные товары")}</h2>
              <Link href="/catalog" className="section-more">
                {tr("Смотреть все")} <ArrowRight size={17} />
              </Link>
            </div>
            <HomeCardGrid className="product-grid product-grid-4">
              {featuredProducts.map((product, index) => (
                <ProductReveal key={product.id} index={index} columns={4}>
                  <ProductCard product={product} home />
                </ProductReveal>
              ))}
            </HomeCardGrid>
          </section>
        )}

        <section className="shell home-categories-section">
          <div className="section-head">
            <h2>{tr("Каталог")}</h2>
            <Link href="/catalog" className="section-more">
              {tr("Все разделы")} <ArrowRight size={17} />
            </Link>
          </div>
          <HomeCardGrid className="home-categories-grid">
            {featuredRoots.slice(0, 12).map((category) => (
              <CategoryTile
                key={category.id}
                slug={category.slug}
                name={category.nameRu}
                childCount={categories.filter((child) => child.parentId === category.id).length}
              />
            ))}
          </HomeCardGrid>
        </section>

        <HomeAdvertising ads={content.ads} />

        <div id="home-collections">
          {(["sale", "new"] as const).map(
            (kind) =>
              collections[kind].length > 0 && (
                <section
                  className="shell home-products-section"
                  key={kind}
                  aria-labelledby={`home-${kind}-title`}
                >
                  <div className="section-head">
                    <h2 id={`home-${kind}-title`}>
                      {kind === "new" ? tr("Новинки") : tr("Акции")}
                    </h2>
                    <Link href="/catalog" className="section-more">
                      {tr("В каталог")} <ArrowRight size={17} />
                    </Link>
                  </div>
                  <HomeCardGrid className="product-grid product-grid-4">
                    {collections[kind].map((product, index) => (
                      <ProductReveal key={product.id} index={index} columns={4}>
                        <ProductCard product={product} home />
                      </ProductReveal>
                    ))}
                  </HomeCardGrid>
                </section>
              ),
          )}
        </div>

        {moreProducts.length > 0 && (
          <section className="shell home-products-section">
            <div className="section-head">
              <h2>{tr("Рекомендуем")}</h2>
              <Link href="/catalog" className="section-more">
                {tr("Все товары")} <ArrowRight size={17} />
              </Link>
            </div>
            <HomeCardGrid className="product-grid product-grid-4">
              {moreProducts.map((product, index) => (
                <ProductReveal key={product.id} index={index} columns={4}>
                  <ProductCard product={product} home />
                </ProductReveal>
              ))}
            </HomeCardGrid>
          </section>
        )}

        <RecentlyViewedSection />

        <section className="shell home-trust-section home-trust-final" aria-label={tr("Преимущества")}>
          <div className="section-head">
            <h2>{tr("Почему StroySnab")}</h2>
          </div>
          <div className="home-trust-grid">
            <article className="home-trust-card">
              <span className="home-trust-icon" aria-hidden="true">
                <ShieldCheck size={22} />
              </span>
              <div>
                <h3>{tr("Проверенные поставщики")}</h3>
                <p>{tr("Сертифицированные материалы и официальный каталог инструмента JCTOP.")}</p>
              </div>
            </article>
            <article className="home-trust-card">
              <span className="home-trust-icon" aria-hidden="true">
                <Truck size={22} />
              </span>
              <div>
                <h3>{tr("Доставка на объект")}</h3>
                <p>{tr("Адрес и способ получения — при оформлении заказа по всему Таджикистану.")}</p>
              </div>
            </article>
            <article className="home-trust-card">
              <span className="home-trust-icon" aria-hidden="true">
                <FileSpreadsheet size={22} />
              </span>
              <div>
                <h3>{tr("Расчёт по фото или смете")}</h3>
                <p>{tr("Загрузите список или фото накладной — подготовим подбор и стоимость.")}</p>
              </div>
            </article>
            <article className="home-trust-card">
              <span className="home-trust-icon" aria-hidden="true">
                <Headphones size={22} />
              </span>
              <div>
                <h3>{tr("Поддержка по заказам")}</h3>
                <p>{tr("Помогаем с комплектацией, заменами и документами на каждую поставку.")}</p>
              </div>
            </article>
          </div>
        </section>

        <script
          nonce={(await headers()).get("x-nonce") ?? undefined}
          suppressHydrationWarning
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: "StroySnab",
                  url: publicSiteOrigin(),
                  telephone: publicContacts.phone,
                  email: publicContacts.officeEmail,
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: "Душанбе",
                    addressCountry: "TJ",
                    streetAddress: publicContacts.address,
                  },
                },
                {
                  "@type": "WebSite",
                  name: "Stroysnab.tj",
                  url: publicSiteOrigin(),
                  potentialAction: {
                    "@type": "SearchAction",
                    target: `${publicSiteOrigin()}/catalog?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }).replace(/</g, "\\u003c"),
          }}
        />
      </main>
      <SiteFooter />
    </>
  );
}
