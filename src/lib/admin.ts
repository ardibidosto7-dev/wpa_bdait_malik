import seed from "../../db/seed.json";
import { execute, hasDatabase, query, transaction } from "./db";
import { HttpError } from "./api";
import { hashPin } from "./auth";
import { recordAudit, restoreStock } from "./orders";
import type {
  AuditLogRow,
  Category,
  CustomerRow,
  Promo,
  RefundRequest,
  Role,
  Section,
  Shift,
  StaffUser,
  StockMovementRow,
  StoreTable,
} from "./types";

const DEFAULT_SETTINGS = seed.settings as Record<string, string>;
const SETTING_KEYS = new Set(Object.keys(DEFAULT_SETTINGS));

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new HttpError(message, 400);
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function money(value: unknown): number {
  const parsed = Math.round(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return new Date(value).toISOString();
}

function sqlDate(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace("T", " ");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "produk";
}

function requireDb(): void {
  if (!hasDatabase()) {
    throw new HttpError(
      "Database belum dikonfigurasi. Isi DATABASE_URL dari Neon lalu jalankan db:migrate dan db:seed.",
      503,
    );
  }
}

/* ───────────────────────────── produk ──────────────────────────────────── */

export type AdminProduct = {
  id: number;
  slug: string;
  name: string;
  section: Section;
  description: string;
  price: number;
  cost: number;
  sku: string | null;
  barcode: string | null;
  image: string | null;
  emoji: string | null;
  trackStock: boolean;
  stock: number;
  minStock: number;
  isAvailable: boolean;
  isPopular: boolean;
  categoryId: number;
  categoryName: string;
  updatedAt: string;
};

type AdminProductRow = {
  id: number;
  slug: string;
  name: string;
  section: Section;
  description: string | null;
  price: number;
  cost: number;
  sku: string | null;
  barcode: string | null;
  image: string | null;
  emoji: string | null;
  track_stock: number;
  stock: number;
  min_stock: number;
  is_available: number;
  is_popular: number;
  category_id: number;
  category_name: string;
  updated_at: Date;
};

function mapAdminProduct(row: AdminProductRow): AdminProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    section: row.section,
    description: row.description ?? "",
    price: Number(row.price),
    cost: Number(row.cost ?? 0),
    sku: row.sku,
    barcode: row.barcode,
    image: row.image,
    emoji: row.emoji,
    trackStock: Boolean(row.track_stock),
    stock: Number(row.stock),
    minStock: Number(row.min_stock),
    isAvailable: Boolean(row.is_available),
    isPopular: Boolean(row.is_popular),
    categoryId: row.category_id,
    categoryName: row.category_name,
    updatedAt: toIso(row.updated_at)!,
  };
}

export async function listAdminProducts(): Promise<AdminProduct[]> {
  if (!hasDatabase()) return [];
  const rows = await query<AdminProductRow>(
    `SELECT p.id, p.slug, p.name, p.section, p.description, p.price, p.cost, p.sku, p.barcode,
            p.image, p.emoji, p.track_stock, p.stock, p.min_stock, p.is_available, p.is_popular,
            p.category_id, c.name AS category_name, p.updated_at
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.archived = 0
     ORDER BY p.section ASC, c.sort_order ASC, p.name ASC
     LIMIT 500`,
  );
  return rows.map(mapAdminProduct);
}

export type ProductInput = {
  name?: string;
  categoryId?: number;
  description?: string;
  price?: number;
  cost?: number;
  sku?: string;
  barcode?: string;
  image?: string;
  emoji?: string;
  trackStock?: boolean;
  stock?: number;
  minStock?: number;
  isAvailable?: boolean;
  isPopular?: boolean;
};

async function uniqueSlug(base: string, ignoreId = 0): Promise<string> {
  let candidate = slugify(base);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const rows = await query<{ id: number }>("SELECT id FROM products WHERE slug = ? LIMIT 1", [
      candidate,
    ]);
    if (rows.length === 0 || rows[0].id === ignoreId) return candidate;
    candidate = `${slugify(base)}-${attempt + 2}`;
  }
  throw new HttpError("Gagal membuat slug unik. Ubah nama produk.", 409);
}

export async function saveProduct(
  input: ProductInput,
  actor: string,
  id?: number,
): Promise<AdminProduct> {
  requireDb();

  const name = clean(input.name, 120);
  assert(name.length >= 2, "Nama produk minimal 2 karakter.");
  const price = money(input.price);
  if (input.price !== undefined) assert(Number(input.price) >= 0, "Harga tidak valid.");
  const cost = money(input.cost);
  const categoryId = Number(input.categoryId);
  const categories = await query<{ id: number; section: Section }>(
    "SELECT id, section FROM categories WHERE id = ? LIMIT 1",
    [categoryId],
  );
  assert(categories.length > 0, "Kategori tidak ditemukan.");
  const category = categories[0];

  const stock = Math.trunc(Number(input.stock ?? 0));
  assert(Number.isFinite(stock) && stock >= 0, "Stok tidak valid.");

  if (id) {
    const existing = await query<{ id: number; slug: string }>(
      "SELECT id, slug FROM products WHERE id = ? LIMIT 1",
      [id],
    );
    assert(existing.length > 0, "Produk tidak ditemukan.");
    await execute(
      `UPDATE products SET category_id = ?, name = ?, section = ?, description = ?, price = ?,
         cost = ?, sku = ?, barcode = ?, image = ?, emoji = ?, track_stock = ?, stock = ?,
         min_stock = ?, is_available = ?, is_popular = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        categoryId,
        name,
        category.section,
        clean(input.description, 1000) || null,
        price,
        cost,
        clean(input.sku, 40) || null,
        clean(input.barcode, 64) || null,
        clean(input.image, 255) || null,
        clean(input.emoji, 8) || null,
        input.trackStock ? 1 : 0,
        stock,
        Math.max(0, Math.trunc(Number(input.minStock ?? 0))),
        input.isAvailable === false ? 0 : 1,
        input.isPopular ? 1 : 0,
        id,
      ],
    );
    await recordAudit(actor, "product.update", "product", String(id), { name, price });
  } else {
    const slug = await uniqueSlug(name);
    const result = await execute(
      `INSERT INTO products
        (category_id, slug, name, section, description, price, cost, sku, barcode, image, emoji,
         track_stock, stock, min_stock, is_available, is_popular, archived)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        categoryId,
        slug,
        name,
        category.section,
        clean(input.description, 1000) || null,
        price,
        cost,
        clean(input.sku, 40) || null,
        clean(input.barcode, 64) || null,
        clean(input.image, 255) || null,
        clean(input.emoji, 8) || null,
        input.trackStock ? 1 : 0,
        stock,
        Math.max(0, Math.trunc(Number(input.minStock ?? 0))),
        input.isAvailable === false ? 0 : 1,
        input.isPopular ? 1 : 0,
      ],
    );
    id = result.insertId;
    if (stock > 0) {
      await execute(
        `INSERT INTO stock_movements (product_id, type, qty, before_qty, after_qty, reference, note, actor)
         VALUES (?, 'in', ?, 0, ?, 'stok-awal', 'Stok awal produk', ?)`,
        [id, stock, stock, actor],
      );
    }
    await recordAudit(actor, "product.create", "product", String(id), { name, price });
  }

  const rows = await query<AdminProductRow>(
    `SELECT p.id, p.slug, p.name, p.section, p.description, p.price, p.cost, p.sku, p.barcode,
            p.image, p.emoji, p.track_stock, p.stock, p.min_stock, p.is_available, p.is_popular,
            p.category_id, c.name AS category_name, p.updated_at
     FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ? LIMIT 1`,
    [id],
  );
  return mapAdminProduct(rows[0]);
}

export async function archiveProduct(id: number, actor: string): Promise<void> {
  requireDb();
  const result = await execute(
    "UPDATE products SET archived = 1, is_available = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  if (result.affectedRows === 0) throw new HttpError("Produk tidak ditemukan.", 404);
  await recordAudit(actor, "product.archive", "product", String(id));
}

/* ───────────────────────────── kategori ────────────────────────────────── */

export type AdminCategory = Category & { sortOrder: number; active: boolean; productCount: number };

export async function listAdminCategories(): Promise<AdminCategory[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{
    id: number;
    slug: string;
    name: string;
    section: Section;
    sort_order: number;
    active: number;
    product_count: number;
  }>(
    `SELECT c.id, c.slug, c.name, c.section, c.sort_order, c.active,
            (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.archived = 0) AS product_count
     FROM categories c ORDER BY c.section ASC, c.sort_order ASC, c.id ASC`,
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    section: row.section,
    sortOrder: Number(row.sort_order),
    active: Boolean(row.active),
    productCount: Number(row.product_count),
  }));
}

export async function saveCategory(
  input: { name?: string; section?: Section; sortOrder?: number },
  actor: string,
  id?: number,
): Promise<void> {
  requireDb();
  const name = clean(input.name, 80);
  assert(name.length >= 2, "Nama kategori minimal 2 karakter.");
  const section: Section = input.section === "kelontong" ? "kelontong" : "cafe";
  const sortOrder = Math.trunc(Number(input.sortOrder ?? 0)) || 0;

  if (id) {
    const result = await execute(
      "UPDATE categories SET name = ?, section = ?, sort_order = ? WHERE id = ?",
      [name, section, sortOrder, id],
    );
    if (result.affectedRows === 0) throw new HttpError("Kategori tidak ditemukan.", 404);
    await execute(
      "UPDATE products SET section = ?, updated_at = CURRENT_TIMESTAMP WHERE category_id = ?",
      [section, id],
    );
    await recordAudit(actor, "category.update", "category", String(id), { name });
    return;
  }

  const slug = await (async () => {
    let candidate = slugify(name);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const rows = await query<{ id: number }>("SELECT id FROM categories WHERE slug = ? LIMIT 1", [
        candidate,
      ]);
      if (rows.length === 0) return candidate;
      candidate = `${slugify(name)}-${attempt + 2}`;
    }
    throw new HttpError("Gagal membuat slug kategori.", 409);
  })();

  const result = await execute(
    "INSERT INTO categories (slug, name, section, sort_order, active) VALUES (?, ?, ?, ?, 1)",
    [slug, name, section, sortOrder],
  );
  await recordAudit(actor, "category.create", "category", String(result.insertId), { name });
}

export async function archiveCategory(id: number, actor: string): Promise<void> {
  requireDb();
  const rows = await query<{ count: number }>(
    "SELECT COUNT(*) AS count FROM products WHERE category_id = ? AND archived = 0",
    [id],
  );
  if (Number(rows[0]?.count ?? 0) > 0) {
    throw new HttpError("Kategori masih dipakai produk. Pindahkan produknya dulu.", 409);
  }
  await execute("UPDATE categories SET active = 0 WHERE id = ?", [id]);
  await recordAudit(actor, "category.archive", "category", String(id));
}

/* ───────────────────────────── stok ────────────────────────────────────── */

export async function listStockMovements(limit = 60): Promise<StockMovementRow[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{
    id: number;
    product_name: string;
    type: StockMovementRow["type"];
    qty: number;
    before_qty: number;
    after_qty: number;
    reference: string | null;
    note: string | null;
    actor: string | null;
    created_at: Date;
  }>(
    `SELECT m.id, COALESCE(p.name, 'Produk terhapus') AS product_name, m.type, m.qty,
            m.before_qty, m.after_qty, m.reference, m.note, m.actor, m.created_at
     FROM stock_movements m LEFT JOIN products p ON p.id = m.product_id
     ORDER BY m.id DESC LIMIT ?`,
    [Math.min(Math.max(limit, 1), 200)],
  );
  return rows.map((row) => ({
    id: row.id,
    productName: row.product_name,
    type: row.type,
    qty: Number(row.qty),
    beforeQty: Number(row.before_qty),
    afterQty: Number(row.after_qty),
    reference: row.reference,
    note: row.note,
    actor: row.actor,
    createdAt: toIso(row.created_at)!,
  }));
}

export async function adjustStock(
  input: { productId?: number; mode?: "in" | "opname"; qty?: number; count?: number; note?: string },
  actor: string,
): Promise<{ productName: string; before: number; after: number }> {
  requireDb();
  const productId = Number(input.productId);
  const mode = input.mode === "opname" ? "opname" : "in";
  const note = clean(input.note, 160);

  return transaction(async (conn) => {
    const [rows] = (await conn.query(
      "SELECT id, name, stock, track_stock FROM products WHERE id = ? AND archived = 0 LIMIT 1 FOR UPDATE",
      [productId],
    )) as [Array<{ id: number; name: string; stock: number; track_stock: number }>, unknown];
    if (rows.length === 0) throw new HttpError("Produk tidak ditemukan.", 404);
    const product = rows[0];
    const before = Number(product.stock);

    let after: number;
    let type: "in" | "adjustment";
    let qty: number;

    if (mode === "opname") {
      after = Math.trunc(Number(input.count));
      assert(Number.isFinite(after) && after >= 0, "Jumlah hitung fisik tidak valid.");
      qty = after - before;
      type = "adjustment";
    } else {
      qty = Math.trunc(Number(input.qty));
      assert(Number.isFinite(qty) && qty > 0, "Jumlah barang masuk harus lebih dari 0.");
      after = before + qty;
      type = "in";
    }

    await conn.query(
      "UPDATE products SET stock = ?, track_stock = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [after, productId],
    );
    await conn.query(
      `INSERT INTO stock_movements (product_id, type, qty, before_qty, after_qty, reference, note, actor)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        type,
        mode === "opname" ? qty : qty,
        before,
        after,
        mode === "opname" ? "opname" : "barang-masuk",
        note || (mode === "opname" ? "Stok opname" : "Barang masuk"),
        actor,
      ],
    );
    await recordAudit(actor, mode === "opname" ? "stock.opname" : "stock.in", "product", String(productId), {
      before,
      after,
    });
    return { productName: product.name, before, after };
  });
}

/* ───────────────────────────── promo ───────────────────────────────────── */

type PromoRow = {
  id: number;
  code: string;
  title: string;
  type: "percent" | "amount";
  value: number;
  max_discount: number;
  min_spend: number;
  starts_at: Date | null;
  ends_at: Date | null;
  usage_limit: number;
  used_count: number;
  active: number;
};

function mapPromo(row: PromoRow): Promo {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    type: row.type,
    value: Number(row.value),
    maxDiscount: Number(row.max_discount),
    minSpend: Number(row.min_spend),
    startsAt: toIso(row.starts_at),
    endsAt: toIso(row.ends_at),
    usageLimit: Number(row.usage_limit),
    usedCount: Number(row.used_count),
    active: Boolean(row.active),
  };
}

export async function listPromos(): Promise<Promo[]> {
  if (!hasDatabase()) return [];
  const rows = await query<PromoRow>("SELECT * FROM promos ORDER BY created_at DESC, id DESC");
  return rows.map(mapPromo);
}

export async function savePromo(
  input: {
    id?: number;
    code?: string;
    title?: string;
    type?: "percent" | "amount";
    value?: number;
    maxDiscount?: number;
    minSpend?: number;
    startsAt?: string;
    endsAt?: string;
    usageLimit?: number;
    active?: boolean;
  },
  actor: string,
): Promise<void> {
  requireDb();
  const code = clean(input.code, 32).toUpperCase().replace(/\s+/g, "");
  assert(/^[A-Z0-9-]{3,32}$/.test(code), "Kode promo 3-32 karakter (huruf/angka/strip).");
  const title = clean(input.title, 120);
  assert(title.length >= 3, "Judul promo minimal 3 karakter.");
  const type = input.type === "amount" ? "amount" : "percent";
  const value = money(input.value);
  assert(value > 0, "Nilai promo harus lebih dari 0.");
  if (type === "percent") assert(value <= 100, "Persentase promo maksimal 100.");
  const startsAt = sqlDate(input.startsAt);
  const endsAt = sqlDate(input.endsAt);
  if (startsAt && endsAt) assert(startsAt <= endsAt, "Tanggal berakhir harus setelah mulai.");

  const params = [
    code,
    title,
    type,
    value,
    money(input.maxDiscount),
    money(input.minSpend),
    startsAt,
    endsAt,
    Math.max(0, Math.trunc(Number(input.usageLimit ?? 0))),
    input.active === false ? 0 : 1,
  ];

  if (input.id) {
    await execute(
      `UPDATE promos SET code = ?, title = ?, type = ?, value = ?, max_discount = ?, min_spend = ?,
         starts_at = ?, ends_at = ?, usage_limit = ?, active = ? WHERE id = ?`,
      [...params, input.id],
    );
    await recordAudit(actor, "promo.update", "promo", String(input.id), { code });
  } else {
    const result = await execute(
      `INSERT INTO promos (code, title, type, value, max_discount, min_spend, starts_at, ends_at,
         usage_limit, used_count, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      params,
    );
    await recordAudit(actor, "promo.create", "promo", String(result.insertId), { code });
  }
}

export async function deletePromo(id: number, actor: string): Promise<void> {
  requireDb();
  await execute("DELETE FROM promos WHERE id = ?", [id]);
  await recordAudit(actor, "promo.delete", "promo", String(id));
}

export type PromoPreview = {
  valid: boolean;
  reason?: string;
  code: string;
  discount: number;
  title?: string;
};

export async function previewPromo(code: string, subtotal: number): Promise<PromoPreview> {
  const normalized = clean(code, 32).toUpperCase();
  if (!hasDatabase()) return { valid: false, code: normalized, discount: 0, reason: "Database belum aktif." };
  if (!normalized) return { valid: false, code: "", discount: 0, reason: "Kode promo kosong." };

  const rows = await query<PromoRow>(
    `SELECT * FROM promos WHERE code = ? AND active = 1
       AND (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP)
       AND (ends_at IS NULL OR ends_at >= CURRENT_TIMESTAMP)
     LIMIT 1`,
    [normalized],
  );
  if (rows.length === 0) {
    return { valid: false, code: normalized, discount: 0, reason: "Kode promo tidak aktif atau tidak ada." };
  }
  const promo = rows[0];
  if (Number(promo.usage_limit) > 0 && Number(promo.used_count) >= Number(promo.usage_limit)) {
    return { valid: false, code: normalized, discount: 0, reason: "Kuota promo sudah habis." };
  }
  if (subtotal < Number(promo.min_spend)) {
    return {
      valid: false,
      code: normalized,
      discount: 0,
      reason: `Minimal belanja Rp${Number(promo.min_spend).toLocaleString("id-ID")}.`,
    };
  }

  let discount =
    promo.type === "percent"
      ? Math.round((subtotal * Number(promo.value)) / 100)
      : Number(promo.value);
  if (Number(promo.max_discount) > 0) discount = Math.min(discount, Number(promo.max_discount));
  discount = Math.min(discount, subtotal);

  return { valid: true, code: promo.code, discount, title: promo.title };
}

/* ───────────────────────────── pengguna ────────────────────────────────── */

export async function listUsers(): Promise<StaffUser[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{
    id: number;
    name: string;
    username: string;
    role: Role;
    phone: string | null;
    active: number;
    created_at: Date;
  }>("SELECT id, name, username, role, phone, active, created_at FROM users ORDER BY id ASC");
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    phone: row.phone,
    active: Boolean(row.active),
    createdAt: toIso(row.created_at)!,
  }));
}

export async function saveUser(
  input: {
    id?: number;
    name?: string;
    username?: string;
    role?: Role;
    phone?: string;
    pin?: string;
    active?: boolean;
  },
  actor: string,
): Promise<void> {
  requireDb();
  const name = clean(input.name, 80);
  assert(name.length >= 2, "Nama pengguna minimal 2 karakter.");
  const role: Role = input.role === "admin" ? "admin" : input.role === "kasir" ? "kasir" : "publik";
  const phone = clean(input.phone, 24);
  const pin = clean(input.pin, 12);

  if (input.id) {
    const rows = await query<{ id: number; role: Role; active: number; username: string }>(
      "SELECT id, role, active, username FROM users WHERE id = ? LIMIT 1",
      [input.id],
    );
    assert(rows.length > 0, "Pengguna tidak ditemukan.");
    const current = rows[0];

    if (current.role === "admin" && (role !== "admin" || input.active === false)) {
      const admins = await query<{ count: number }>(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND active = 1 AND id <> ?",
        [input.id],
      );
      assert(Number(admins[0]?.count ?? 0) > 0, "Minimal harus ada satu admin aktif.");
      assert(current.username !== actor, "Tidak bisa menurunkan peran akun sendiri.");
    }

    const fields = ["name = ?", "role = ?", "phone = ?", "active = ?"];
    const params: unknown[] = [name, role, phone || null, input.active === false ? 0 : 1];
    if (pin) {
      assert(/^[0-9]{6,12}$/.test(pin), "PIN harus 6-12 angka.");
      fields.push("pin_hash = ?");
      params.push(hashPin(pin));
    }
    params.push(input.id);
    await execute(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, params);
    await recordAudit(actor, "user.update", "user", String(input.id), { role });
    return;
  }

  const username = clean(input.username, 40).toLowerCase();
  assert(/^[a-z0-9._-]{3,40}$/.test(username), "Username 3-40 karakter (huruf kecil/angka/._-).");
  assert(/^[0-9]{6,12}$/.test(pin), "PIN harus 6-12 angka.");
  const existing = await query<{ id: number }>("SELECT id FROM users WHERE username = ? LIMIT 1", [
    username,
  ]);
  assert(existing.length === 0, "Username sudah dipakai.");

  const result = await execute(
    "INSERT INTO users (name, username, role, phone, pin_hash, active) VALUES (?, ?, ?, ?, ?, ?)",
    [name, username, role, phone || null, hashPin(pin), input.active === false ? 0 : 1],
  );
  await recordAudit(actor, "user.create", "user", String(result.insertId), { username, role });
}

export async function deactivateUser(id: number, actor: string): Promise<void> {
  requireDb();
  const rows = await query<{ id: number; username: string; role: Role }>(
    "SELECT id, username, role FROM users WHERE id = ? LIMIT 1",
    [id],
  );
  if (rows.length === 0) throw new HttpError("Pengguna tidak ditemukan.", 404);
  const user = rows[0];
  assert(user.username !== actor, "Tidak bisa menonaktifkan akun sendiri.");
  if (user.role === "admin") {
    const admins = await query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND active = 1 AND id <> ?",
      [id],
    );
    assert(Number(admins[0]?.count ?? 0) > 0, "Minimal harus ada satu admin aktif.");
  }
  await execute("UPDATE users SET active = 0 WHERE id = ?", [id]);
  await recordAudit(actor, "user.deactivate", "user", String(id));
}

/* ───────────────────────────── meja ────────────────────────────────────── */

export type AdminTable = StoreTable & { seats: number; active: boolean };

export async function listAdminTables(): Promise<AdminTable[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{ id: number; code: string; name: string; seats: number; active: number }>(
    "SELECT id, code, name, seats, active FROM tables ORDER BY code ASC",
  );
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    seats: Number(row.seats),
    active: Boolean(row.active),
  }));
}

export async function saveTable(
  input: { id?: number; code?: string; name?: string; seats?: number; active?: boolean },
  actor: string,
): Promise<void> {
  requireDb();
  const code = clean(input.code, 8).toUpperCase();
  assert(/^[A-Z0-9-]{1,8}$/.test(code), "Kode meja 1-8 karakter (huruf/angka/strip).");
  const name = clean(input.name, 40) || `Meja ${code}`;
  const seats = Math.min(Math.max(Math.trunc(Number(input.seats ?? 4)) || 4, 1), 50);
  const active = input.active === false ? 0 : 1;

  const duplicate = await query<{ id: number }>("SELECT id FROM tables WHERE code = ? LIMIT 1", [code]);
  if (duplicate.length > 0 && duplicate[0].id !== input.id) {
    throw new HttpError("Kode meja sudah dipakai.", 409);
  }

  if (input.id) {
    await execute("UPDATE tables SET code = ?, name = ?, seats = ?, active = ? WHERE id = ?", [
      code,
      name,
      seats,
      active,
      input.id,
    ]);
    await recordAudit(actor, "table.update", "table", String(input.id), { code });
  } else {
    const result = await execute(
      "INSERT INTO tables (code, name, seats, active) VALUES (?, ?, ?, ?)",
      [code, name, seats, active],
    );
    await recordAudit(actor, "table.create", "table", String(result.insertId), { code });
  }
}

export async function archiveTable(id: number, actor: string): Promise<void> {
  requireDb();
  await execute("UPDATE tables SET active = 0 WHERE id = ?", [id]);
  await recordAudit(actor, "table.archive", "table", String(id));
}

/* ───────────────────────────── pengaturan ──────────────────────────────── */

export async function listSettings(): Promise<Record<string, string>> {
  const values = { ...DEFAULT_SETTINGS };
  if (!hasDatabase()) return values;
  const rows = await query<{ key: string; value: string }>('SELECT "key", "value" FROM settings');
  for (const row of rows) values[row.key] = row.value;
  return values;
}

export async function updateSettings(
  input: Record<string, unknown>,
  actor: string,
): Promise<Record<string, string>> {
  requireDb();
  const changed: string[] = [];
  for (const [key, raw] of Object.entries(input)) {
    if (!SETTING_KEYS.has(key)) continue;
    const value = typeof raw === "string" ? raw.trim().slice(0, 500) : String(raw ?? "");
    await execute(
      `INSERT INTO settings ("key", "value") VALUES (?, ?)
       ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"`,
      [key, value],
    );
    changed.push(key);
  }
  if (changed.length === 0) throw new HttpError("Tidak ada pengaturan yang dikenali.", 400);
  await recordAudit(actor, "settings.update", "settings", "all", { keys: changed });
  return listSettings();
}

/* ───────────────────────────── pelanggan & loyalitas ───────────────────── */

export async function listCustomers(limit = 100): Promise<CustomerRow[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{
    phone: string;
    name: string;
    orders: number;
    total_spent: number;
    last_order_at: Date;
  }>(
    `SELECT customer_phone AS phone, MAX(customer_name) AS name, COUNT(*) AS orders,
            SUM(total) AS total_spent, MAX(created_at) AS last_order_at
     FROM orders
     WHERE customer_phone IS NOT NULL AND customer_phone <> '' AND status NOT IN ('dibatalkan','refund')
     GROUP BY customer_phone
     ORDER BY last_order_at DESC
     LIMIT ?`,
    [Math.min(Math.max(limit, 1), 300)],
  );

  const points = await query<{ phone: string; points: number | null }>(
    "SELECT customer_phone AS phone, SUM(points) AS points FROM loyalty_points GROUP BY customer_phone",
  );
  const pointMap = new Map(points.map((row) => [row.phone, Number(row.points ?? 0)]));

  return rows.map((row) => ({
    phone: row.phone,
    name: row.name,
    orders: Number(row.orders),
    totalSpent: Number(row.total_spent),
    points: pointMap.get(row.phone) ?? 0,
    lastOrderAt: toIso(row.last_order_at)!,
  }));
}

export async function adjustLoyalty(
  input: { phone?: string; points?: number; note?: string },
  actor: string,
): Promise<void> {
  requireDb();
  const phone = clean(input.phone, 24);
  assert(/^[0-9+\-\s]{8,24}$/.test(phone), "Nomor HP tidak valid.");
  const points = Math.trunc(Number(input.points));
  assert(Number.isFinite(points) && points !== 0 && Math.abs(points) <= 100000, "Jumlah poin tidak valid.");
  await execute(
    "INSERT INTO loyalty_points (customer_phone, points, note) VALUES (?, ?, ?)",
    [phone, points, clean(input.note, 160) || "Penyesuaian manual admin"],
  );
  await recordAudit(actor, "loyalty.adjust", "customer", phone, { points });
}

/* ───────────────────────────── refund ──────────────────────────────────── */

type RefundRow = {
  id: number;
  order_code: string;
  customer_name: string;
  total: number;
  reason: string;
  requested_by: string;
  status: RefundRequest["status"];
  decided_by: string | null;
  decision_note: string | null;
  created_at: Date;
  decided_at: Date | null;
};

function mapRefund(row: RefundRow): RefundRequest {
  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    total: Number(row.total),
    reason: row.reason,
    requestedBy: row.requested_by,
    status: row.status,
    decidedBy: row.decided_by,
    decisionNote: row.decision_note,
    createdAt: toIso(row.created_at)!,
    decidedAt: toIso(row.decided_at),
  };
}

export async function listRefunds(limit = 50): Promise<RefundRequest[]> {
  if (!hasDatabase()) return [];
  const rows = await query<RefundRow>(
    `SELECT r.id, r.order_code, o.customer_name, o.total, r.reason, r.requested_by, r.status,
            r.decided_by, r.decision_note, r.created_at, r.decided_at
     FROM refund_requests r LEFT JOIN orders o ON o.id = r.order_id
     ORDER BY (r.status = 'menunggu') DESC, r.id DESC LIMIT ?`,
    [Math.min(Math.max(limit, 1), 100)],
  );
  return rows.map(mapRefund);
}

export async function requestRefund(
  code: string,
  reason: string,
  actor: string,
): Promise<{ id: number }> {
  requireDb();
  const cleaned = clean(reason, 255);
  assert(cleaned.length >= 5, "Alasan refund minimal 5 karakter.");

  const rows = await query<{ id: number; status: string; payment_status: string }>(
    "SELECT id, status, payment_status FROM orders WHERE code = ? LIMIT 1",
    [code.toUpperCase()],
  );
  if (rows.length === 0) throw new HttpError("Pesanan tidak ditemukan.", 404);
  const order = rows[0];
  assert(order.status !== "refund" && order.status !== "dibatalkan", "Pesanan sudah dibatalkan/refund.");

  const pending = await query<{ id: number }>(
    "SELECT id FROM refund_requests WHERE order_id = ? AND status = 'menunggu' LIMIT 1",
    [order.id],
  );
  assert(pending.length === 0, "Sudah ada permintaan refund yang menunggu persetujuan.");

  const result = await execute(
    "INSERT INTO refund_requests (order_id, order_code, reason, requested_by, status) VALUES (?, ?, ?, ?, 'menunggu')",
    [order.id, code.toUpperCase(), cleaned, actor],
  );
  await recordAudit(actor, "refund.request", "order", code.toUpperCase(), { reason: cleaned });
  return { id: result.insertId };
}

export async function decideRefund(
  id: number,
  decision: "disetujui" | "ditolak",
  note: string,
  actor: string,
): Promise<void> {
  requireDb();
  const rows = await query<{
    id: number;
    order_id: number;
    order_code: string;
    status: string;
  }>("SELECT id, order_id, order_code, status FROM refund_requests WHERE id = ? LIMIT 1", [id]);
  if (rows.length === 0) throw new HttpError("Permintaan refund tidak ditemukan.", 404);
  const request = rows[0];
  assert(request.status === "menunggu", "Permintaan ini sudah diputuskan.");

  if (decision === "ditolak") {
    await execute(
      "UPDATE refund_requests SET status = 'ditolak', decided_by = ?, decision_note = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?",
      [actor, clean(note, 255) || null, id],
    );
    await recordAudit(actor, "refund.reject", "order", request.order_code);
    return;
  }

  assert(decision === "disetujui", "Keputusan tidak dikenal.");

  await transaction(async (conn) => {
    const [orders] = (await conn.query(
      "SELECT id, status, payment_status, promo_code, customer_phone FROM orders WHERE id = ? LIMIT 1 FOR UPDATE",
      [request.order_id],
    )) as [
      Array<{
        id: number;
        status: string;
        payment_status: string;
        promo_code: string | null;
        customer_phone: string | null;
      }>,
      unknown,
    ];
    if (orders.length === 0) throw new HttpError("Pesanan tidak ditemukan.", 404);
    const order = orders[0];

    if (order.payment_status === "paid") {
      await restoreStock(conn, order.id);
    }
    await conn.query(
      "UPDATE orders SET status = 'refund', payment_status = 'refunded' WHERE id = ?",
      [order.id],
    );
    await conn.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [order.id]);

    if (order.promo_code) {
      await conn.query(
        "UPDATE promos SET used_count = GREATEST(used_count - 1, 0) WHERE code = ?",
        [order.promo_code],
      );
    }

    if (order.customer_phone) {
      const [earned] = (await conn.query(
        "SELECT COALESCE(SUM(points), 0) AS points FROM loyalty_points WHERE order_id = ?",
        [order.id],
      )) as [Array<{ points: number }>, unknown];
      const totalPoints = Number(earned[0]?.points ?? 0);
      if (totalPoints > 0) {
        await conn.query(
          "INSERT INTO loyalty_points (customer_phone, order_id, points, note) VALUES (?, ?, ?, 'Poin ditarik karena refund')",
          [order.customer_phone, order.id, -totalPoints],
        );
      }
    }

    await conn.query(
      `INSERT INTO order_status_history (order_id, status, actor, note)
       VALUES (?, 'refund', ?, ?)`,
      [order.id, actor, clean(note, 160) || "Refund disetujui admin."],
    );
    await conn.query(
      "UPDATE refund_requests SET status = 'disetujui', decided_by = ?, decision_note = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?",
      [actor, clean(note, 255) || null, id],
    );
  });

  await recordAudit(actor, "refund.approve", "order", request.order_code);
}

/* ───────────────────────────── audit ───────────────────────────────────── */

export async function listAuditLogs(limit = 80): Promise<AuditLogRow[]> {
  if (!hasDatabase()) return [];
  const rows = await query<{
    id: number;
    actor: string;
    action: string;
    entity: string | null;
    entity_id: string | null;
    meta_json: unknown;
    created_at: Date;
  }>(
    "SELECT id, actor, action, entity, entity_id, meta_json, created_at FROM audit_logs ORDER BY id DESC LIMIT ?",
    [Math.min(Math.max(limit, 1), 300)],
  );
  return rows.map((row) => ({
    id: row.id,
    actor: row.actor,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    meta: row.meta_json ? JSON.stringify(row.meta_json) : null,
    createdAt: toIso(row.created_at)!,
  }));
}
