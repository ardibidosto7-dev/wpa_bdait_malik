import seed from "../../db/seed.json";
import { hasDatabase, query } from "./db";
import type { Category, Product, ProductOption, Section, StoreTable } from "./types";

type ProductRow = {
  id: number;
  slug: string;
  name: string;
  section: Section;
  description: string | null;
  price: number;
  cost: number;
  sku: string | null;
  image: string | null;
  emoji: string | null;
  track_stock: number;
  stock: number;
  min_stock: number;
  is_available: number;
  is_popular: number;
  category_id: number;
  category_name: string;
  category_slug: string;
};

type OptionRow = {
  id: number;
  product_id: number;
  name: string;
  type: "variant" | "addon";
  required: number;
  max_select: number;
  value_id: number | null;
  label: string | null;
  price_delta: number | null;
  is_default: number | null;
};

export type ProductFilter = {
  section?: Section;
  category?: string;
  q?: string;
  sort?: "popular" | "price-asc" | "price-desc" | "name";
  limit?: number;
};

/* ───────────────────────────── fallback (mode demo) ───────────────────── */

type SeedOption = {
  name: string;
  type: "variant" | "addon";
  required?: number;
  max_select?: number;
  values: { label: string; delta: number; default?: number }[];
};

type SeedProduct = {
  slug: string;
  name: string;
  category: string;
  section: Section;
  description?: string;
  price: number;
  cost?: number;
  image: string | null;
  emoji?: string;
  sku?: string;
  popular?: number;
  track_stock?: number;
  stock?: number;
  min_stock?: number;
  options: SeedOption[];
};

const seedCategories = seed.categories as { slug: string; name: string; section: Section }[];
const seedProducts = seed.products as SeedProduct[];

function fallbackCategories(): Category[] {
  return seedCategories.map((category, index) => ({
    id: index + 1,
    slug: category.slug,
    name: category.name,
    section: category.section,
  }));
}

function fallbackProducts(): Product[] {
  const categories = fallbackCategories();
  let optionId = 1;
  let valueId = 1;

  return seedProducts.map((product, index) => {
    const category = categories.find((item) => item.slug === product.category) ?? categories[0];
    return {
      id: index + 1,
      slug: product.slug,
      name: product.name,
      section: product.section,
      description: product.description ?? "",
      price: product.price,
      cost: product.cost ?? 0,
      sku: product.sku ?? null,
      image: product.image,
      emoji: product.emoji ?? null,
      trackStock: Boolean(product.track_stock),
      stock: product.stock ?? 0,
      minStock: product.min_stock ?? 0,
      isAvailable: true,
      isPopular: Boolean(product.popular),
      categoryId: category.id,
      categoryName: category.name,
      categorySlug: category.slug,
      options: product.options.map((option, optionIndex) => {
        const currentOptionId = optionId++;
        return {
          id: currentOptionId,
          name: option.name,
          type: option.type,
          required: Boolean(option.required),
          maxSelect: option.max_select ?? (option.type === "addon" ? 2 : 1),
          values: option.values.map((value, valueIndex) => ({
            id: valueId++,
            label: value.label,
            priceDelta: value.delta,
            isDefault: Boolean(value.default),
          })),
        } satisfies ProductOption;
      }),
    };
  });
}

/* ───────────────────────────── akses database ─────────────────────────── */

const ORDER_BY: Record<NonNullable<ProductFilter["sort"]>, string> = {
  popular: "p.is_popular DESC, p.name ASC",
  "price-asc": "p.price ASC, p.name ASC",
  "price-desc": "p.price DESC, p.name ASC",
  name: "p.name ASC",
};

function attachOptions(products: Product[], rows: OptionRow[]): Product[] {
  const byProduct = new Map<number, Map<number, ProductOption>>();

  for (const row of rows) {
    if (!byProduct.has(row.product_id)) byProduct.set(row.product_id, new Map());
    const options = byProduct.get(row.product_id)!;
    if (!options.has(row.id)) {
      options.set(row.id, {
        id: row.id,
        name: row.name,
        type: row.type,
        required: Boolean(row.required),
        maxSelect: row.max_select,
        values: [],
      });
    }
    if (row.value_id && row.label !== null) {
      options.get(row.id)!.values.push({
        id: row.value_id,
        label: row.label,
        priceDelta: row.price_delta ?? 0,
        isDefault: Boolean(row.is_default),
      });
    }
  }

  return products.map((product) => ({
    ...product,
    options: Array.from(byProduct.get(product.id)?.values() ?? []),
  }));
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    section: row.section,
    description: row.description ?? "",
    price: Number(row.price),
    cost: Number(row.cost ?? 0),
    sku: row.sku,
    image: row.image,
    emoji: row.emoji,
    trackStock: Boolean(row.track_stock),
    stock: Number(row.stock),
    minStock: Number(row.min_stock),
    isAvailable: Boolean(row.is_available),
    isPopular: Boolean(row.is_popular),
    categoryId: row.category_id,
    categoryName: row.category_name,
    categorySlug: row.category_slug,
    options: [],
  };
}

export async function getCategories(section?: Section): Promise<Category[]> {
  if (!hasDatabase()) {
    return fallbackCategories().filter((category) => !section || category.section === section);
  }

  const rows = await query<{ id: number; slug: string; name: string; section: Section }>(
    `SELECT id, slug, name, section FROM categories
     WHERE active = 1 ${section ? "AND section = ?" : ""}
     ORDER BY sort_order ASC, id ASC`,
    section ? [section] : [],
  );
  return rows;
}

export async function getProducts(filter: ProductFilter = {}): Promise<Product[]> {
  if (!hasDatabase()) return filterFallback(fallbackProducts(), filter);

  const where = ["p.archived = 0"];
  const params: unknown[] = [];

  if (filter.section) {
    where.push("p.section = ?");
    params.push(filter.section);
  }
  if (filter.category) {
    where.push("c.slug = ?");
    params.push(filter.category);
  }
  if (filter.q) {
    where.push("(p.name ILIKE ? OR p.description ILIKE ? OR c.name ILIKE ?)");
    const term = `%${filter.q}%`;
    params.push(term, term, term);
  }

  const orderBy = ORDER_BY[filter.sort ?? "popular"];
  const limit = Math.min(Math.max(filter.limit ?? 100, 1), 200);

  const rows = await query<ProductRow>(
    `SELECT p.id, p.slug, p.name, p.section, p.description, p.price, p.cost, p.sku, p.image, p.emoji,
            p.track_stock, p.stock, p.min_stock, p.is_available, p.is_popular,
            p.category_id, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${orderBy}
     LIMIT ${limit}`,
    params,
  );

  const products = rows.map(mapProduct);
  if (products.length === 0) return products;

  const optionRows = await query<OptionRow>(
    `SELECT o.id, o.product_id, o.name, o.type, o.required, o.max_select,
            v.id AS value_id, v.label, v.price_delta, v.is_default
     FROM product_options o
     LEFT JOIN product_option_values v ON v.option_id = o.id
     WHERE o.product_id IN (?)
     ORDER BY o.sort_order ASC, o.id ASC, v.sort_order ASC, v.id ASC`,
    [products.map((product) => product.id)],
  );

  return attachOptions(products, optionRows);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!hasDatabase()) {
    return fallbackProducts().find((product) => product.slug === slug) ?? null;
  }

  const rows = await query<ProductRow>(
    `SELECT p.id, p.slug, p.name, p.section, p.description, p.price, p.cost, p.sku, p.image, p.emoji,
            p.track_stock, p.stock, p.min_stock, p.is_available, p.is_popular,
            p.category_id, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.slug = ? AND p.archived = 0
     LIMIT 1`,
    [slug],
  );
  if (rows.length === 0) return null;

  const product = mapProduct(rows[0]);
  const optionRows = await query<OptionRow>(
    `SELECT o.id, o.product_id, o.name, o.type, o.required, o.max_select,
            v.id AS value_id, v.label, v.price_delta, v.is_default
     FROM product_options o
     LEFT JOIN product_option_values v ON v.option_id = o.id
     WHERE o.product_id = ?
     ORDER BY o.sort_order ASC, o.id ASC, v.sort_order ASC, v.id ASC`,
    [product.id],
  );

  return attachOptions([product], optionRows)[0];
}

export async function getProductsByIds(ids: number[]): Promise<Product[]> {
  const unique = Array.from(new Set(ids)).filter((id) => Number.isInteger(id) && id > 0);
  if (unique.length === 0) return [];

  if (!hasDatabase()) {
    return fallbackProducts().filter((product) => unique.includes(product.id));
  }

  const rows = await query<ProductRow>(
    `SELECT p.id, p.slug, p.name, p.section, p.description, p.price, p.cost, p.sku, p.image, p.emoji,
            p.track_stock, p.stock, p.min_stock, p.is_available, p.is_popular,
            p.category_id, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.archived = 0 AND p.id IN (?)`,
    [unique],
  );

  if (rows.length === 0) return [];

  const optionRows = await query<OptionRow>(
    `SELECT o.id, o.product_id, o.name, o.type, o.required, o.max_select,
            v.id AS value_id, v.label, v.price_delta, v.is_default
     FROM product_options o
     LEFT JOIN product_option_values v ON v.option_id = o.id
     WHERE o.product_id IN (?)
     ORDER BY o.sort_order ASC, o.id ASC, v.sort_order ASC, v.id ASC`,
    [rows.map((row) => row.id)],
  );

  return attachOptions(rows.map(mapProduct), optionRows);
}

export async function getTables(): Promise<StoreTable[]> {
  if (!hasDatabase()) {
    return seed.tables.map((table, index) => ({ id: index + 1, ...table }));
  }
  return query<StoreTable>("SELECT id, code, name FROM tables WHERE active = 1 ORDER BY code ASC");
}

function filterFallback(products: Product[], filter: ProductFilter): Product[] {
  let result = [...products];

  if (filter.section) result = result.filter((product) => product.section === filter.section);
  if (filter.category) result = result.filter((product) => product.categorySlug === filter.category);
  if (filter.q) {
    const term = filter.q.toLowerCase();
    result = result.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        product.description.toLowerCase().includes(term) ||
        product.categoryName.toLowerCase().includes(term),
    );
  }

  switch (filter.sort ?? "popular") {
    case "price-asc":
      result.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      result.sort((a, b) => b.price - a.price);
      break;
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name, "id"));
      break;
    default:
      result.sort(
        (a, b) => Number(b.isPopular) - Number(a.isPopular) || a.name.localeCompare(b.name, "id"),
      );
  }

  return result.slice(0, Math.min(filter.limit ?? 100, 200));
}
