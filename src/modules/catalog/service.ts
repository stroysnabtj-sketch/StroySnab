import { productPrice } from "@/modules/pricing/product-price";
import { publicProductText, publicProductBrand } from "@/modules/catalog/public-text";
import { attributeNumber } from "./attribute-values";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  categories,
  productAttributes,
  productImages,
  products,
  supplierOffers,
  suppliers,
} from "@/db/schema";
import type { CatalogQuery, PublicProduct, SmartFilterFacetGroup } from "./types";
import { getSmartFiltersForCategory } from "./categories-data";

import { visibleCategoryIds } from "./category-visibility";

const FOLD_FROM = "ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯӢҚӮҲҶҒ";
const FOLD_TO = "abcdefghijklmnopqrstuvwxyzабвгдеежзийклмнопрстуфхцчшщъыьэюяӣқӯҳҷғ";

function foldSearchText(value: string): string {
  return value.toLocaleLowerCase("ru").replace(/ё/g, "е");
}

function sqlFold(column: unknown) {
  return sql`translate(coalesce(${column}, ''), ${FOLD_FROM}, ${FOLD_TO})`;
}

export function isIdentifierAttribute(name: string) {
  return /^(?:артикул|модель|штрих[ -]?код|код\s+idh|sku|model|barcode|ean|gtin)(?=$|[\s:_-])/iu.test(name.trim());
}

function displayAttribute(slug: string, attribute: { name: string; value: string }) {
  const field = getSmartFiltersForCategory(slug).find(
    (item) => item.key === attribute.name || item.label === attribute.name,
  );
  const number = field?.type === "range" ? attributeNumber(attribute.value, field.unit) : undefined;
  const boolean =
    field?.type === "boolean"
      ? ({ true: "Да", false: "Нет", "1": "Да", "0": "Нет" } as Record<string, string>)[
          attribute.value
        ]
      : undefined;
  return {
    name: field?.label ?? attribute.name,
    value:
      number !== undefined
        ? `${number}${field?.unit ? ` ${field.unit}` : ""}`
        : (boolean ?? attribute.value),
  };
}

function retailOffers<T extends { supplierPriceDirams: bigint }>(
  offers: T[],
  percent: (offer: T) => string,
) {
  return offers
    .filter((o) => o.supplierPriceDirams > 0n)
    .map((o) => ({ ...o, customerPriceDirams: productPrice(o.supplierPriceDirams, percent(o)) }));
}

export async function listCatalog(query: CatalogQuery) {
  const db = await getDb();
  const conditions = [
    eq(products.status, "PUBLISHED"),
    sql`${categories.id} in (${visibleCategoryIds})`,
  ];
  let categoryIsParent = !query.category;
  if (query.category) {
    const tree = await db
      .select()
      .from(categories)
      .where(sql`${categories.id} in (${visibleCategoryIds})`);
    const root = tree.find((c) => c.slug === query.category);
    categoryIsParent = !!root && tree.some((c) => c.parentId === root.id);
    const ids = new Set(root ? [root.id] : []);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of tree)
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          changed = true;
        }
    }
    conditions.push(ids.size ? inArray(products.categoryId, [...ids]) : sql`false`);
  }
  const search = query.q?.trim();
  const normalizedSearch = search ? foldSearchText(search) : "";
  const tokens = normalizedSearch ? normalizedSearch.split(/\s+/).filter(Boolean).slice(0, 6) : [];
  if (normalizedSearch) {
    const ftsVector = sql`to_tsvector('russian', ${sqlFold(products.nameRu)} || ' ' || ${sqlFold(products.descriptionRu)} || ' ' || ${sqlFold(products.brand)})`;
    const ftsMatch = sql`${ftsVector} @@ plainto_tsquery('russian', ${normalizedSearch})`;
    if (tokens.length > 1) {
      const allTokensSubstring = and(
        ...tokens.map((token) => {
          const pattern = `%${token}%`;
          return sql`(${sqlFold(products.nameRu)} LIKE ${pattern} OR ${sqlFold(products.nameTg)} LIKE ${pattern} OR ${sqlFold(products.sku)} LIKE ${pattern} OR ${sqlFold(products.descriptionRu)} LIKE ${pattern} OR ${sqlFold(products.descriptionTg)} LIKE ${pattern} OR ${sqlFold(products.brand)} LIKE ${pattern})`;
        }),
      )!;
      conditions.push(sql`(${ftsMatch} OR ${allTokensSubstring})`);
    } else {
      const pattern = `%${normalizedSearch}%`;
      conditions.push(
        sql`(${ftsMatch} OR similarity(${sqlFold(products.nameRu)}, ${normalizedSearch}) > 0.12 OR ${sqlFold(products.nameRu)} LIKE ${pattern} OR ${sqlFold(products.nameTg)} LIKE ${pattern} OR ${sqlFold(products.descriptionRu)} LIKE ${pattern} OR ${sqlFold(products.descriptionTg)} LIKE ${pattern} OR ${sqlFold(products.sku)} LIKE ${pattern} OR ${sqlFold(products.brand)} LIKE ${pattern})`,
      );
    }
  }
  const rows = await db
    .select({ product: products, category: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(asc(products.nameRu), asc(products.id));
  const ids = rows.map((r) => r.product.id);
  const [offerRows, rawAttributes, images] = ids.length
    ? await Promise.all([
        db
          .select({ offer: supplierOffers })
          .from(supplierOffers)
          .innerJoin(suppliers, eq(supplierOffers.supplierId, suppliers.id))
          .where(
            and(
              inArray(supplierOffers.productId, ids),
              eq(supplierOffers.isActive, "true"),
              eq(suppliers.status, "ACTIVE"),
            ),
          ),
        db.select().from(productAttributes).where(inArray(productAttributes.productId, ids)),
        db
          .select()
          .from(productImages)
          .where(inArray(productImages.productId, ids))
          .orderBy(asc(productImages.sort), asc(productImages.id)),
      ])
    : [[], [], []];
  const fieldDefinitions = getSmartFiltersForCategory(query.category).filter(
    (field) => !["brand", "price", "inStock"].includes(field.key) &&
      !isIdentifierAttribute(field.key) && !isIdentifierAttribute(field.label),
  );
  const canonicalKey = (key: string) =>
    fieldDefinitions.find((field) => field.key === key || field.label === key)?.key ?? key;
  const attrs = rawAttributes
    .filter(
      (a) => !isIdentifierAttribute(a.name) &&
        (!["Бренд", "brand", "Производитель"].includes(a.name) || publicProductBrand(a.value)),
    )
    .map((attribute) => {
      const field = fieldDefinitions.find(
        (field) => field.key === attribute.name || field.label === attribute.name,
      );
      const numeric =
        field?.type === "range" ? attributeNumber(attribute.value, field.unit) : undefined;
      return {
        ...attribute,
        name: field?.key ?? attribute.name,
        value: numeric === undefined ? attribute.value : String(numeric),
      };
    });
  const ranges = Object.fromEntries(
    Object.entries(query.attributeRanges ?? {})
      .filter(([key]) => !isIdentifierAttribute(key))
      .map(([key, bounds]) => [canonicalKey(key), bounds]),
  );
  const productRates = new Map(rows.map(({ product }) => [product.id, product.markupPercent]));
  const priced = retailOffers(
    offerRows.map((r) => r.offer),
    (offer) => productRates.get(offer.productId)!,
  );
  const candidates: PublicProduct[] = rows.flatMap(({ product, category }) => {
    const offers = priced
      .filter((o) => o.productId === product.id)
      .sort((a, b) =>
        Number(b.unlimitedStock) - Number(a.unlimitedStock) ||
        (a.customerPriceDirams < b.customerPriceDirams
          ? -1
          : a.customerPriceDirams > b.customerPriceDirams
            ? 1
            : 0),
      );
    const best =
      offers.find((o) => Number(o.stockQty) - Number(o.reservedQty) >= Number(o.minOrderQty)) ??
      offers[0];
    const image = images.find((i) => i.productId === product.id);
    return [
      {
        id: product.id,
        sku: product.sku,
        slug: product.slug,
        name: publicProductText(product.nameRu),
        nameTg: product.nameTg ? publicProductText(product.nameTg) : null,
        descriptionTg: product.descriptionTg ? publicProductText(product.descriptionTg) : null,
        categoryNameTg: category.nameTg,
        description: product.descriptionRu ? publicProductText(product.descriptionRu) : null,
        categoryId: category.id,
        categorySlug: category.slug,
        categoryName: category.nameRu,
        brand: publicProductBrand(product.brand),
        unit: product.unit,
        priceDirams: best?.customerPriceDirams.toString() ?? null,
        minOrderQty: best?.minOrderQty ?? "1",
        stockQty: best ? Math.max(0, Number(best.stockQty) - Number(best.reservedQty)).toString() : "0",
        offerId: best?.id ?? null,
        offerCount: best ? 1 : 0,
        leadTimeDays: best?.leadTimeDays ?? 0,
        keyAttributes: attrs
          .filter((a) => a.productId === product.id)
          .slice(0, 3)
          .map((a) => displayAttribute(category.slug, a)),
        imageKey: image ? `/api/files/${image.fileId}` : null,
        imageUrl: image ? `/api/files/${image.fileId}` : null,
      },
    ];
  });
  const brands = (query.brands?.filter(Boolean) ?? (query.brand ? [query.brand] : [])).filter(
    (brand) => publicProductBrand(brand),
  );
  const selected = Object.fromEntries(
    Object.entries(query.attributes ?? {}).filter(([key]) => !isIdentifierAttribute(key)).map(([key, value]) => [
      canonicalKey(key),
      (Array.isArray(value) ? value : [value]).filter(Boolean),
    ]),
  );
  if (query.attributeName && query.attributeValue && !isIdentifierAttribute(query.attributeName))
    selected[canonicalKey(query.attributeName)] = [query.attributeValue];
  const min = query.minPrice && /^\d+$/.test(query.minPrice) ? BigInt(query.minPrice) : null;
  const max = query.maxPrice && /^\d+$/.test(query.maxPrice) ? BigInt(query.maxPrice) : null;
  const matches = (item: PublicProduct, exclude?: string) => {
    if (query.inStock && Number(item.stockQty) < Number(item.minOrderQty)) return false;
    if (item.priceDirams === null && (min !== null || max !== null)) return false;
    if (item.priceDirams !== null && (
      (min !== null && BigInt(item.priceDirams) < min) ||
      (max !== null && BigInt(item.priceDirams) > max)
    ))
      return false;
    if (exclude !== "brand" && brands.length && (!item.brand || !brands.includes(item.brand)))
      return false;
    if (
      !Object.entries(ranges).every(
        ([key, bounds]) =>
          key === exclude ||
          attrs.some((attribute) => {
            if (attribute.productId !== item.id || attribute.name !== key) return false;
            const value = attributeNumber(attribute.value);
            return (
              value !== undefined &&
              (bounds.min === undefined || value >= bounds.min) &&
              (bounds.max === undefined || value <= bounds.max)
            );
          }),
      )
    )
      return false;
    return Object.entries(selected).every(
      ([key, values]) =>
        key === exclude ||
        !values.length ||
        attrs.some((a) => a.productId === item.id && a.name === key && values.includes(a.value)),
    );
  };
  const definitions = [...fieldDefinitions];
  if (!categoryIsParent)
    for (const name of new Set(attrs.map((attribute) => attribute.name)))
      if (!definitions.some((field) => field.key === name))
        definitions.push({ key: name, label: name, type: "checkbox" });
  const facets: SmartFilterFacetGroup[] = definitions.flatMap((definition) => {
    const eligible = new Set(
      candidates.filter((item) => matches(item, definition.key)).map((item) => item.id),
    );
    const counts = new Map<string, Set<string>>();
    const populated = new Set<string>();
    for (const attribute of attrs)
      if (attribute.name === definition.key && eligible.has(attribute.productId)) {
        const ids = counts.get(attribute.value) ?? new Set<string>();
        ids.add(attribute.productId);
        counts.set(attribute.value, ids);
        populated.add(attribute.productId);
      }
    const active = !!selected[definition.key]?.length || !!ranges[definition.key];
    if (!active && (counts.size < 2 || populated.size / Math.max(1, eligible.size) < 0.2))
      return [];
    const values = new Set([...counts.keys(), ...(selected[definition.key] ?? [])]);
    const numeric = [...counts.keys()]
      .map((value) => attributeNumber(value))
      .filter((value): value is number => value !== undefined);
    const type =
      definition.type === "range" && numeric.length
        ? "range"
        : definition.type === "range"
          ? "checkbox"
          : definition.type;
    return [
      {
        key: definition.key,
        label: definition.label,
        type,
        unit: definition.unit,
        isExtra: definition.isExtra,
        ...(type === "range" ? { min: Math.min(...numeric), max: Math.max(...numeric) } : {}),
        options: [...values].map((value) => ({ value, count: counts.get(value)?.size ?? 0 })),
      },
    ];
  });
  const items = candidates.filter((i) => matches(i));
  const priceCompare = (a: PublicProduct, b: PublicProduct) => {
    if (a.priceDirams === null) return b.priceDirams === null ? 0 : 1;
    if (b.priceDirams === null) return -1;
    const x = BigInt(a.priceDirams);
    const y = BigInt(b.priceDirams);
    return (x < y ? -1 : x > y ? 1 : 0) * (query.sort === "price_desc" ? -1 : 1);
  };
  if (query.sort === "price_asc" || query.sort === "price_desc") items.sort(priceCompare);
  else if (search) {
    const qLower = foldSearchText(search);
    const rank = (item: PublicProduct) => {
      const skuLower = foldSearchText(item.sku);
      const nameLower = foldSearchText(item.name);
      if (skuLower === qLower) return 0;
      if (skuLower.startsWith(qLower)) return 1;
      if (nameLower.startsWith(qLower)) return 2;
      if (nameLower.includes(qLower)) return 3;
      const tokenHits = tokens.filter((t) => nameLower.includes(t)).length;
      return 10 - tokenHits;
    };
    items.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "ru"));
  } else if (query.sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  if (query.diverse) {
    const groups = new Map<string, PublicProduct[]>();
    for (const item of items) {
      const group = groups.get(item.categoryId) ?? [];
      group.push(item);
      groups.set(item.categoryId, group);
    }
    const varied: PublicProduct[] = [];
    let available = true;
    while (available) {
      available = false;
      for (const group of groups.values()) {
        const item = group.shift();
        if (item) {
          varied.push(item);
          available = true;
        }
      }
    }
    items.splice(0, items.length, ...varied);
  }
  const total = items.length;
  const pageSize = Number.isFinite(query.pageSize)
    ? Math.min(100, Math.max(1, Math.floor(query.pageSize!)))
    : 24;
  const page = Number.isFinite(query.page)
    ? Math.min(Math.max(1, Math.ceil(total / pageSize)), Math.max(1, Math.floor(query.page!)))
    : 1;
  const brandCounts = new Map<string, number>();
  for (const item of candidates.filter((i) => matches(i, "brand")))
    if (item.brand) brandCounts.set(item.brand, (brandCounts.get(item.brand) ?? 0) + 1);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    pageSize,
    brands: [...new Set([...brandCounts.keys(), ...brands])].sort(),
    brandFacets: [...brandCounts].map(([value, count]) => ({ value, count })),
    attributeValues: [...new Set(attrs.filter((a) => a.name === "Назначение").map((a) => a.value))],
    facets,
  };
}

export async function getPublicProduct(slug: string, includeRelated = true) {
  const db = await getDb();
  const [row] = await db
    .select({ product: products, category: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.slug, slug),
        eq(products.status, "PUBLISHED"),
        sql`${categories.id} in (${visibleCategoryIds})`,
      ),
    )
    .limit(1);

  if (!row) return null;

  const [offerRows, attributes, images] = await Promise.all([
    db
      .select({
        offer: supplierOffers,
      })
      .from(supplierOffers)
      .innerJoin(suppliers, eq(supplierOffers.supplierId, suppliers.id))
      .where(
        and(
          eq(supplierOffers.productId, row.product.id),
          eq(supplierOffers.isActive, "true"),
          eq(suppliers.status, "ACTIVE"),
        ),
      ),
    db.select().from(productAttributes).where(eq(productAttributes.productId, row.product.id)),
    db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, row.product.id))
      .orderBy(asc(productImages.sort)),
  ]);

  const offers = retailOffers(
    offerRows.map(({ offer }) => offer),
    () => row.product.markupPercent,
  );
  offers.sort((a, b) => {
    const stocked = (offer: typeof a) =>
      Number(offer.stockQty) - Number(offer.reservedQty) >= Number(offer.minOrderQty);
    return (
      Number(stocked(b)) - Number(stocked(a)) ||
      Number(b.unlimitedStock) - Number(a.unlimitedStock) ||
      (a.customerPriceDirams < b.customerPriceDirams
        ? -1
        : a.customerPriceDirams > b.customerPriceDirams
          ? 1
          : 0)
    );
  });

  const relatedProducts = includeRelated
    ? (await listCatalog({ category: row.category.slug, pageSize: 13 })).items
        .filter((product) => product.id !== row.product.id)
        .slice(0, 12)
    : [];

  return {
    product: {
      id: row.product.id,
      sku: row.product.sku,
      slug: row.product.slug,
      nameRu: publicProductText(row.product.nameRu),
      nameTg: row.product.nameTg ? publicProductText(row.product.nameTg) : null,
      descriptionTg: row.product.descriptionTg
        ? publicProductText(row.product.descriptionTg)
        : null,
      descriptionRu: row.product.descriptionRu
        ? publicProductText(row.product.descriptionRu)
        : null,
      brand: publicProductBrand(row.product.brand),
      unit: row.product.unit,
    },
    category: row.category,
    attributes: attributes
      .filter(
        (a) => !["Бренд", "brand", "Производитель"].includes(a.name) || publicProductBrand(a.value),
      )
      .map((attribute) => ({
        ...attribute,
        ...displayAttribute(row.category.slug, attribute),
      })),
    images,
    relatedProducts,
    offers: offers.slice(0, 1).map((offer) => {
      return {
        id: offer.id,
        priceDirams: offer.customerPriceDirams.toString(),
        stockQty: Math.max(0, Number(offer.stockQty) - Number(offer.reservedQty)).toString(),
        minOrderQty: offer.minOrderQty,
        leadTimeDays: offer.leadTimeDays,
      };
    }),
  };
}

export async function searchSuggestions(q: string) {
  const query = q.trim();
  if (query.length < 2) return [];
  const normalizedQuery = foldSearchText(query);
  const db = await getDb();
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean).slice(0, 5);
  const ftsVector = sql`to_tsvector('russian', ${sqlFold(products.nameRu)} || ' ' || ${sqlFold(products.descriptionRu)} || ' ' || ${sqlFold(products.brand)})`;
  const ftsMatch = sql`${ftsVector} @@ plainto_tsquery('russian', ${normalizedQuery})`;
  const matchCondition =
    tokens.length > 1
      ? sql`(${ftsMatch} OR ${and(
          ...tokens.map((token) => {
            const pattern = `%${token}%`;
            return sql`(${sqlFold(products.nameRu)} LIKE ${pattern} OR ${sqlFold(products.nameTg)} LIKE ${pattern} OR ${sqlFold(products.sku)} LIKE ${pattern} OR ${sqlFold(products.descriptionRu)} LIKE ${pattern})`;
          }),
        )!})`
      : or(
          sql`${sqlFold(products.sku)} LIKE ${`%${normalizedQuery}%`}`,
          sql`${sqlFold(products.nameRu)} LIKE ${`%${normalizedQuery}%`}`,
          sql`${sqlFold(products.nameTg)} LIKE ${`%${normalizedQuery}%`}`,
          sql`${sqlFold(products.descriptionRu)} LIKE ${`%${normalizedQuery}%`}`,
          ftsMatch,
          sql`similarity(${sqlFold(products.nameRu)}, ${normalizedQuery}) > 0.12`,
        );

  const items = await db
    .select({
      id: products.id,
      name: products.nameRu,
      nameTg: products.nameTg,
      sku: products.sku,
      slug: products.slug,
    })
    .from(products)
    .where(
      and(
        eq(products.status, "PUBLISHED"),
        sql`${products.categoryId} in (${visibleCategoryIds})`,
        matchCondition,
      ),
    )
    .orderBy(
      sql`case
        when ${sqlFold(products.sku)} = ${normalizedQuery} then 0
        when ${sqlFold(products.sku)} like ${`${normalizedQuery}%`} then 1
        when ${sqlFold(products.nameRu)} like ${`${normalizedQuery}%`} then 2
        when ${sqlFold(products.nameRu)} like ${`%${normalizedQuery}%`} then 3
        else 4
      end`,
      desc(sql`similarity(${sqlFold(products.nameRu)}, ${normalizedQuery})`),
      asc(products.nameRu),
    )
    .limit(7);
  const details = await getPublicProductsByIds(items.map((item) => item.id));
  const byId = new Map(details.map((item) => [item.id, item]));
  return items.map(({ id, ...item }) => ({
    ...item,
    imageUrl: byId.get(id)?.imageUrl,
    priceDirams: byId.get(id)?.priceDirams,
    categoryName: byId.get(id)?.categoryName,
    categoryNameTg: byId.get(id)?.categoryNameTg,
    categorySlug: byId.get(id)?.categorySlug,
    name: publicProductText(item.name),
    nameTg: item.nameTg ? publicProductText(item.nameTg) : null,
  }));
}

export type PublicProductWithAttributes = PublicProduct & {
  allAttributes?: { name: string; value: string }[];
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getPublicProductsByIds(
  rawIds: string[],
  includeAttributes = false,
): Promise<PublicProductWithAttributes[]> {
  const uniqueIds = [...new Set(rawIds.map((id) => id.trim()).filter((id) => UUID_RE.test(id)))].slice(
    0,
    24,
  );
  if (!uniqueIds.length) return [];
  const db = await getDb();
  const rows = await db
    .select({ product: products, category: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        inArray(products.id, uniqueIds),
        eq(products.status, "PUBLISHED"),
        sql`${categories.id} in (${visibleCategoryIds})`,
      ),
    );
  if (!rows.length) return [];
  const foundIds = rows.map((r) => r.product.id);
  const [offerRows, rawAttributes, images] = await Promise.all([
    db
      .select({ offer: supplierOffers })
      .from(supplierOffers)
      .innerJoin(suppliers, eq(supplierOffers.supplierId, suppliers.id))
      .where(
        and(
          inArray(supplierOffers.productId, foundIds),
          eq(supplierOffers.isActive, "true"),
          eq(suppliers.status, "ACTIVE"),
        ),
      ),
    db.select().from(productAttributes).where(inArray(productAttributes.productId, foundIds)),
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, foundIds))
      .orderBy(asc(productImages.sort), asc(productImages.id)),
  ]);
  const productRates = new Map(rows.map(({ product }) => [product.id, product.markupPercent]));
  const priced = retailOffers(
    offerRows.map((r) => r.offer),
    (offer) => productRates.get(offer.productId)!,
  );
  const byId = new Map<string, PublicProductWithAttributes>();
  for (const { product, category } of rows) {
    const offers = priced
      .filter((o) => o.productId === product.id)
      .sort(
        (a, b) =>
          Number(b.unlimitedStock) - Number(a.unlimitedStock) ||
          (a.customerPriceDirams < b.customerPriceDirams
            ? -1
            : a.customerPriceDirams > b.customerPriceDirams
              ? 1
              : 0),
      );
    const best =
      offers.find((o) => Number(o.stockQty) - Number(o.reservedQty) >= Number(o.minOrderQty)) ??
      offers[0];
    const image = images.find((i) => i.productId === product.id);
    const prodAttrs = rawAttributes
      .filter(
        (a) =>
          a.productId === product.id &&
          !isIdentifierAttribute(a.name) &&
          (!["Бренд", "brand", "Производитель"].includes(a.name) || publicProductBrand(a.value)),
      )
      .map((a) => displayAttribute(category.slug, a));
    byId.set(product.id, {
      id: product.id,
      sku: product.sku,
      slug: product.slug,
      name: publicProductText(product.nameRu),
      nameTg: product.nameTg ? publicProductText(product.nameTg) : null,
      descriptionTg: product.descriptionTg ? publicProductText(product.descriptionTg) : null,
      categoryNameTg: category.nameTg,
      description: product.descriptionRu ? publicProductText(product.descriptionRu) : null,
      categoryId: category.id,
      categorySlug: category.slug,
      categoryName: category.nameRu,
      brand: publicProductBrand(product.brand),
      unit: product.unit,
      priceDirams: best?.customerPriceDirams.toString() ?? null,
      minOrderQty: best?.minOrderQty ?? "1",
      stockQty: best
        ? Math.max(0, Number(best.stockQty) - Number(best.reservedQty)).toString()
        : "0",
      offerId: best?.id ?? null,
      offerCount: best ? 1 : 0,
      leadTimeDays: best?.leadTimeDays ?? 0,
      keyAttributes: prodAttrs.slice(0, 3),
      imageKey: image ? `/api/files/${image.fileId}` : null,
      imageUrl: image ? `/api/files/${image.fileId}` : null,
      ...(includeAttributes ? { allAttributes: prodAttrs } : {}),
    });
  }
  return uniqueIds.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

export async function listCategories(options: { includeInactive?: boolean } = {}) {
  const db = await getDb();
  return db
    .select()
    .from(categories)
    .where(options.includeInactive ? undefined : sql`${categories.id} in (${visibleCategoryIds})`)
    .orderBy(asc(categories.sort), asc(categories.nameRu));
}
