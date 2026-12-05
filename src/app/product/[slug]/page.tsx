import { fromDirams } from "@/modules/system/money";
import { publicSiteOrigin } from "@/modules/system/site-url";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductDetailView } from "@/components/product-detail-view";
import { ProductDocuments } from "@/components/product-documents";
import { getPublicProduct } from "@/modules/catalog/service";

const loadProduct = cache((slug: string) => getPublicProduct(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await loadProduct(slug);
  if (!item) return { title: "Товар не найден | Stroysnab.tj" };

  return {
    title: `${item.product.nameRu} — купить в Душанбе | Stroysnab.tj`,
    description:
      item.product.descriptionRu ??
      `Купить ${item.product.nameRu} с доставкой по Таджикистану по лучшей цене в магазине Stroysnab.tj.`,
    alternates: { canonical: `/product/${slug}` },
    openGraph: {
      title: item.product.nameRu,
      description: item.product.descriptionRu ?? undefined,
      url: `/product/${slug}`,
      siteName: "Stroysnab.tj",
      type: "website",
      images: item.images[0] ? [{ url: `/api/files/${item.images[0].fileId}` }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await loadProduct(slug);
  if (!item) notFound();

  const best = item.offers[0];
  const origin = publicSiteOrigin();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: item.product.nameRu,
        sku: item.product.sku,
        image: item.images[0] ? `${origin}/api/files/${item.images[0].fileId}` : undefined,
        brand: item.product.brand ? { "@type": "Brand", name: item.product.brand } : undefined,
        description: item.product.descriptionRu,
        offers: best
          ? {
              "@type": "Offer",
              seller: { "@type": "Organization", name: "StroySnab", url: origin },
              priceCurrency: "TJS",
              price: fromDirams(best.priceDirams),
              availability:
                best && Number(best.stockQty) > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
            }
          : undefined,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Главная", item: origin },
          { "@type": "ListItem", position: 2, name: "Каталог", item: `${origin}/catalog` },
          {
            "@type": "ListItem",
            position: 3,
            name: item.category.nameRu,
            item: `${origin}/catalog?category=${encodeURIComponent(item.category.slug)}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: item.product.nameRu,
            item: `${origin}/product/${slug}`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <SiteHeader />
      <main className="shell product-page-shell">
        <ProductDetailView
          product={item.product}
          category={item.category}
          attributes={item.attributes}
          images={item.images}
          offers={item.offers}
          relatedProducts={item.relatedProducts ?? []}
          documents={<ProductDocuments productId={item.product.id} slug={item.product.slug} />}
        />
        {/* Browsers conceal the nonce attribute after parsing the document. */}
        <script
          nonce={(await headers()).get("x-nonce") ?? undefined}
          suppressHydrationWarning
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </main>
      <SiteFooter />
    </>
  );
}
