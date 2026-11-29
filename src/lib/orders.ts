import { randomInt } from "node:crypto";
import { execute, hasDatabase, query, transaction, type DbConnection } from "./db";
import { HttpError } from "./api";
import { getProductsByIds, getTables } from "./catalog";
import { numberSetting, getSettings } from "./settings";
import { formatIDR } from "./money";
import type {
  CheckoutInput,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SelectedOption,
} from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCode(): string {
  const now = new Date();
  const stamp = [
    String(now.getFullYear()).slice(2),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");

  let suffix = "";
  for (let index = 0; index < 4; index += 1) {
    suffix += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `BDM-${stamp}-${suffix}`;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new HttpError(message, 400);
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

type PromoRow = {
  id: number;
  code: string;
  type: "percent" | "amount";
  value: number;
  max_discount: number;
  min_spend: number;
  usage_limit: number;
  used_count: number;
  active: number;
};

export type CreateOrderOptions = {
  source?: "qr" | "online" | "pos";
  idempotencyKey?: string;
  deviceId?: string;
  /** Diskon manual kasir (rupiah), hanya dipakai jalur POS. */
  manualDiscount?: number;
};

export type CreatedOrder = {
  code: string;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
};

export async function createOrder(
  input: CheckoutInput,
  options: CreateOrderOptions = {},
): Promise<CreatedOrder> {
  if (!hasDatabase()) {
    throw new HttpError(
      "Database belum dikonfigurasi. Isi DATABASE_URL dari Neon, lalu jalankan db:migrate dan db:seed.",
      503,
    );
  }

  const name = clean(input.customerName, 80);
  const phone = clean(input.customerPhone, 24);
  const address = clean(input.address, 255);
  const note = clean(input.note, 255);
  const tableCode = clean(input.tableCode, 8);

  assert(name.length >= 2, "Nama pemesan minimal 2 karakter.");
  assert(
    ["dine-in", "takeaway", "delivery"].includes(input.type),
    "Tipe pesanan tidak dikenal.",
  );
  assert(["cash", "transfer"].includes(input.paymentMethod), "Metode bayar tidak dikenal.");
  assert(Array.isArray(input.items) && input.items.length > 0, "Keranjang masih kosong.");
  assert(input.items.length <= 40, "Terlalu banyak jenis item dalam satu pesanan.");

  if (phone) assert(/^[0-9+\-\s]{8,24}$/.test(phone), "Nomor HP tidak valid.");
  if (input.type === "delivery") {
    try {
      const url = new URL(address);
      const host = url.hostname.toLowerCase();
      assert(
        url.protocol === "https:" &&
          (host === "google.com" ||
            host.endsWith(".google.com") ||
            host === "goo.gl" ||
            host === "maps.app.goo.gl"),
        "Lokasi Google Maps yang valid wajib dipilih.",
      );
    } catch {
      throw new HttpError("Lokasi Google Maps yang valid wajib dipilih.", 400);
    }
  }

  if (options.idempotencyKey) {
    const existing = await query<{ code: string; total: number; payment_method: PaymentMethod; payment_status: PaymentStatus; status: OrderStatus }>(
      "SELECT code, total, payment_method, payment_status, status FROM orders WHERE idempotency_key = ? LIMIT 1",
      [options.idempotencyKey],
    );
    if (existing.length > 0) {
      return {
        code: existing[0].code,
        total: Number(existing[0].total),
        paymentMethod: existing[0].payment_method,
        paymentStatus: existing[0].payment_status,
        status: existing[0].status,
      };
    }
  }

  if (input.type === "dine-in") {
    const tables = await getTables();
    assert(
      tables.some((table) => table.code === tableCode),
      "Pilih nomor meja yang tersedia.",
    );
  }

  const requestedIds = input.items.map((item) => Number(item.productId));
  const products = await getProductsByIds(requestedIds);
  const productMap = new Map(products.map((product) => [product.id, product]));

  const lines = input.items.map((item) => {
    const product = productMap.get(Number(item.productId));
    assert(product, "Ada produk yang tidak tersedia lagi. Muat ulang keranjang.");
    assert(product.isAvailable, `${product.name} sedang tidak tersedia.`);

    const qty = Math.floor(Number(item.qty));
    assert(qty >= 1 && qty <= 99, "Jumlah item tidak valid.");

    const requestedValues = Array.isArray(item.optionValueIds)
      ? item.optionValueIds.map(Number).filter((id) => Number.isInteger(id))
      : [];

    const selected: SelectedOption[] = [];

    for (const option of product.options) {
      const chosen = option.values.filter((value) => requestedValues.includes(value.id));
      assert(chosen.length <= option.maxSelect, `Pilihan ${option.name} melebihi batas.`);
      if (option.type === "variant" && option.required) {
        assert(chosen.length === 1, `Pilih ${option.name} terlebih dahulu.`);
      }
      if (option.type === "variant") {
        assert(chosen.length <= 1, `Pilih satu ${option.name}.`);
      }
      for (const value of chosen) {
        selected.push({
          optionId: option.id,
          optionName: option.name,
          valueId: value.id,
          label: value.label,
          priceDelta: value.priceDelta,
        });
      }
    }

    const validValueIds = new Set(product.options.flatMap((option) => option.values.map((value) => value.id)));
    for (const id of requestedValues) {
      assert(validValueIds.has(id), "Pilihan produk tidak valid.");
    }

    const unitPrice = product.price + selected.reduce((sum, option) => sum + option.priceDelta, 0);
    assert(unitPrice >= 0, "Harga produk tidak valid.");

    return {
      product,
      qty,
      unitPrice,
      lineTotal: unitPrice * qty,
      options: selected,
      note: clean(item.note, 160),
    };
  });

  const stockNeeded = new Map<number, number>();
  for (const line of lines) {
    if (!line.product.trackStock) continue;
    const needed = (stockNeeded.get(line.product.id) ?? 0) + line.qty;
    stockNeeded.set(line.product.id, needed);
  }
  for (const [productId, needed] of stockNeeded) {
    const product = productMap.get(productId)!;
    assert(
      product.stock >= needed,
      `Stok ${product.name} tinggal ${product.stock}. Kurangi jumlah pesanan.`,
    );
  }

  const settings = await getSettings();
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  let discount = 0;
  let promoCode: string | null = null;
  if (input.promoCode) {
    const code = clean(input.promoCode, 32).toUpperCase();
    const promos = await query<PromoRow>(
      `SELECT id, code, type, value, max_discount, min_spend, usage_limit, used_count, active
       FROM promos WHERE code = ? AND active = 1
         AND (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP)
         AND (ends_at IS NULL OR ends_at >= CURRENT_TIMESTAMP)
       LIMIT 1`,
      [code],
    );
    if (promos.length > 0) {
      const promo = promos[0];
      const quotaLeft =
        Number(promo.usage_limit) === 0 || Number(promo.used_count) < Number(promo.usage_limit);
      if (quotaLeft && subtotal >= Number(promo.min_spend)) {
        discount =
          promo.type === "percent"
            ? Math.round((subtotal * Number(promo.value)) / 100)
            : Number(promo.value);
        if (promo.max_discount > 0) discount = Math.min(discount, Number(promo.max_discount));
        discount = Math.min(discount, subtotal);
        promoCode = promo.code;
      }
    }
  }

  const manualDiscount = Math.max(0, Math.round(Number(options.manualDiscount ?? 0)));
  if (manualDiscount > 0) discount = Math.min(discount + manualDiscount, subtotal);

  const taxable = Math.max(subtotal - discount, 0);
  const tax = Math.round((taxable * numberSetting(settings, "tax_percent")) / 100);
  const serviceFee = Math.round((taxable * numberSetting(settings, "service_percent")) / 100);
  const deliveryFee =
    input.type === "delivery" ? numberSetting(settings, "delivery_fee", 0) : 0;
  const total = taxable + tax + serviceFee + deliveryFee;

  const paymentStatus: PaymentStatus = input.paymentMethod === "cash" ? "unpaid" : "pending";
  const code = generateCode();

  await transaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO orders
        (code, source, type, table_code, customer_name, customer_phone, address, note, status,
         payment_method, payment_status, subtotal, discount, tax, service_fee, delivery_fee, total,
         promo_code, idempotency_key, device_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'menunggu_pembayaran', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        options.source ?? "online",
        input.type,
        input.type === "dine-in" ? tableCode : null,
        name,
        phone || null,
        input.type === "delivery" ? address : null,
        note || null,
        input.paymentMethod,
        paymentStatus,
        subtotal,
        discount,
        tax,
        serviceFee,
        deliveryFee,
        total,
        promoCode,
        options.idempotencyKey ?? null,
        options.deviceId ?? null,
      ],
    );

    const orderId = (result as { insertId: number }).insertId;

    for (const line of lines) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, name, section, qty, unit_price, line_total, options_json, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          line.product.id,
          line.product.name,
          line.product.section,
          line.qty,
          line.unitPrice,
          line.lineTotal,
          line.options.length > 0 ? JSON.stringify(line.options) : null,
          line.note || null,
        ],
      );
    }

    await conn.query(
      `INSERT INTO payments (order_id, method, amount, status, reference) VALUES (?, ?, ?, 'pending', ?)`,
      [orderId, input.paymentMethod, total, code],
    );

    await conn.query(
      `INSERT INTO order_status_history (order_id, status, actor, note) VALUES (?, 'menunggu_pembayaran', ?, ?)`,
      [
        orderId,
        options.source === "pos" ? "kasir" : "pelanggan",
        `Pesanan dibuat (${formatIDR(total)}).`,
      ],
    );

    if (promoCode) {
      await conn.query("UPDATE promos SET used_count = used_count + 1 WHERE code = ?", [promoCode]);
    }
  });

  return {
    code,
    total,
    paymentMethod: input.paymentMethod,
    paymentStatus,
    status: "menunggu_pembayaran",
  };
}

type OrderRow = {
  id: number;
  code: string;
  source: "qr" | "online" | "pos";
  type: Order["type"];
  table_code: string | null;
  customer_name: string;
  customer_phone: string | null;
  address: string | null;
  note: string | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal: number;
  discount: number;
  tax: number;
  service_fee: number;
  delivery_fee: number;
  total: number;
  created_at: Date;
  paid_at: Date | null;
};

type ItemRow = {
  id: number;
  product_id: number;
  name: string;
  section: OrderItem["section"];
  qty: number;
  unit_price: number;
  line_total: number;
  options_json: unknown;
  note: string | null;
};

type HistoryRow = {
  status: string;
  actor: string;
  note: string | null;
  created_at: Date;
};

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  return new Date(value).toISOString();
}

export async function getOrderByCode(code: string): Promise<Order | null> {
  if (!hasDatabase()) {
    throw new HttpError("Database belum dikonfigurasi.", 503);
  }

  const rows = await query<OrderRow>(
    `SELECT * FROM orders WHERE code = ? LIMIT 1`,
    [code.toUpperCase()],
  );
  if (rows.length === 0) return null;
  const row = rows[0];

  const [items, history] = await Promise.all([
    query<ItemRow>(
      `SELECT id, product_id, name, section, qty, unit_price, line_total, options_json, note
       FROM order_items WHERE order_id = ? ORDER BY id ASC`,
      [row.id],
    ),
    query<HistoryRow>(
      `SELECT status, actor, note, created_at FROM order_status_history
       WHERE order_id = ? ORDER BY id ASC`,
      [row.id],
    ),
  ]);

  return {
    code: row.code,
    source: row.source,
    type: row.type,
    tableCode: row.table_code,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    address: row.address,
    note: row.note,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    tax: Number(row.tax),
    serviceFee: Number(row.service_fee),
    deliveryFee: Number(row.delivery_fee),
    total: Number(row.total),
    createdAt: toIso(row.created_at)!,
    paidAt: toIso(row.paid_at),
    items: items.map((item) => ({
      id: item.id,
      productId: item.product_id,
      name: item.name,
      section: item.section,
      qty: item.qty,
      unitPrice: Number(item.unit_price),
      lineTotal: Number(item.line_total),
      options: Array.isArray(item.options_json) ? (item.options_json as SelectedOption[]) : [],
      note: item.note,
    })),
    history: history.map((entry) => ({
      status: entry.status,
      actor: entry.actor,
      note: entry.note,
      createdAt: toIso(entry.created_at)!,
    })),
  };
}

/** Pelanggan menandai sudah membayar (transfer) → kasir memverifikasi. */
export async function claimPayment(code: string): Promise<Order> {
  if (!hasDatabase()) throw new HttpError("Database belum dikonfigurasi.", 503);

  const rows = await query<{ id: number; status: OrderStatus; payment_method: PaymentMethod }>(
    "SELECT id, status, payment_method FROM orders WHERE code = ? LIMIT 1",
    [code.toUpperCase()],
  );
  if (rows.length === 0) throw new HttpError("Pesanan tidak ditemukan.", 404);

  const order = rows[0];
  if (order.payment_method === "cash") {
    throw new HttpError("Pesanan tunai dibayar langsung di kasir.", 400);
  }
  if (order.status !== "menunggu_pembayaran") {
    throw new HttpError("Status pesanan sudah berubah. Muat ulang halaman.", 409);
  }

  await transaction(async (conn) => {
    await conn.query(
      `UPDATE orders SET status = 'menunggu_verifikasi', payment_status = 'pending' WHERE id = ?`,
      [order.id],
    );
    await conn.query(
      `INSERT INTO order_status_history (order_id, status, actor, note)
       VALUES (?, 'menunggu_verifikasi', 'pelanggan', 'Pelanggan menandai pembayaran sudah dilakukan.')`,
      [order.id],
    );
  });

  const updated = await getOrderByCode(code);
  if (!updated) throw new HttpError("Pesanan tidak ditemukan.", 404);
  return updated;
}

export type StaffOrderRow = {
  code: string;
  customerName: string;
  type: Order["type"];
  tableCode: string | null;
  address: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  total: number;
  createdAt: string;
  itemCount: number;
};

/** Batalkan pesanan tunai yang tidak dikonfirmasi kasir melewati batas waktu. */
export async function expireStaleOrders(): Promise<number> {
  if (!hasDatabase()) return 0;
  const settings = await getSettings();
  const minutes = numberSetting(settings, "order_expiry_minutes", 30);
  if (minutes <= 0) return 0;

  const rows = await query<{ id: number; code: string }>(
    `SELECT id, code FROM orders
     WHERE status = 'menunggu_pembayaran' AND payment_status = 'unpaid'
       AND payment_method = 'cash' AND created_at < CURRENT_TIMESTAMP - (? * INTERVAL '1 minute')
     LIMIT 50`,
    [minutes],
  );
  if (rows.length === 0) return 0;

  for (const row of rows) {
    await transaction(async (conn) => {
      await conn.query("UPDATE orders SET status = 'dibatalkan' WHERE id = ?", [row.id]);
      await conn.query("UPDATE payments SET status = 'failed' WHERE order_id = ?", [row.id]);
      await conn.query(
        `INSERT INTO order_status_history (order_id, status, actor, note)
         VALUES (?, 'dibatalkan', 'sistem', ?)`,
        [row.id, `Pesanan tunai kedaluwarsa setelah ${minutes} menit.`],
      );
    });
  }
  return rows.length;
}

export async function listOrders(limit = 30): Promise<StaffOrderRow[]> {
  if (!hasDatabase()) return [];

  try {
    await expireStaleOrders();
  } catch (error) {
    console.warn("[orders] gagal membatalkan pesanan kedaluwarsa:", error);
  }

  const rows = await query<{
    code: string;
    customer_name: string;
    type: Order["type"];
    table_code: string | null;
    address: string | null;
    status: OrderStatus;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    total: number;
    created_at: Date;
    item_count: number;
  }>(
    `SELECT o.code, o.customer_name, o.type, o.table_code, o.address, o.status, o.payment_method,
            o.payment_status, o.total, o.created_at,
            (SELECT COALESCE(SUM(i.qty), 0) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o
     ORDER BY o.created_at DESC
     LIMIT ?`,
    [Math.min(Math.max(limit, 1), 100)],
  );

  return rows.map((row) => ({
    code: row.code,
    customerName: row.customer_name,
    type: row.type,
    tableCode: row.table_code,
    address: row.address,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    total: Number(row.total),
    createdAt: toIso(row.created_at)!,
    itemCount: Number(row.item_count),
  }));
}

export type DashboardSummary = {
  revenueToday: number;
  ordersToday: number;
  activeOrders: number;
  lowStock: { name: string; stock: number; minStock: number }[];
  topProducts: { name: string; qty: number }[];
};

export async function getDashboardSummary(): Promise<DashboardSummary> {
  if (!hasDatabase()) {
    return { revenueToday: 0, ordersToday: 0, activeOrders: 0, lowStock: [], topProducts: [] };
  }

  // Hari operasional memakai WIB (UTC+7) agar pergantian hari tidak meleset.
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const startWib = new Date(
    Date.UTC(nowWib.getUTCFullYear(), nowWib.getUTCMonth(), nowWib.getUTCDate()),
  );
  const startUtc = new Date(startWib.getTime() - 7 * 60 * 60 * 1000);
  const startSql = startUtc.toISOString().slice(0, 19).replace("T", " ");

  const [totals] = await query<{ revenue: number | null; orders: number | null }>(
    `SELECT SUM(CASE WHEN payment_status = 'paid' THEN total ELSE 0 END) AS revenue, COUNT(*) AS orders
     FROM orders WHERE created_at >= ?`,
    [startSql],
  );

  const [active] = await query<{ count: number }>(
    `SELECT COUNT(*) AS count FROM orders
     WHERE status IN ('menunggu_pembayaran','menunggu_verifikasi','dibayar','diterima','disiapkan','siap')`,
  );

  const lowStock = await query<{ name: string; stock: number; min_stock: number }>(
    `SELECT name, stock, min_stock FROM products
     WHERE archived = 0 AND track_stock = 1 AND stock <= min_stock
     ORDER BY stock ASC LIMIT 8`,
  );

  const topProducts = await query<{ name: string; qty: number }>(
    `SELECT i.name, SUM(i.qty) AS qty
     FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.created_at >= ? AND o.status <> 'dibatalkan'
     GROUP BY i.name ORDER BY qty DESC LIMIT 5`,
    [startSql],
  );

  return {
    revenueToday: Number(totals?.revenue ?? 0),
    ordersToday: Number(totals?.orders ?? 0),
    activeOrders: Number(active?.count ?? 0),
    lowStock: lowStock.map((item) => ({
      name: item.name,
      stock: Number(item.stock),
      minStock: Number(item.min_stock),
    })),
    topProducts: topProducts.map((item) => ({ name: item.name, qty: Number(item.qty) })),
  };
}

export async function updateOrderStatus(
  code: string,
  status: OrderStatus,
  actor: string,
): Promise<void> {
  if (!hasDatabase()) throw new HttpError("Database belum dikonfigurasi.", 503);

  const allowed: OrderStatus[] = [
    "diterima",
    "disiapkan",
    "siap",
    "selesai",
    "dibatalkan",
    "refund",
  ];
  if (!allowed.includes(status)) throw new HttpError("Status tidak dapat diubah.", 400);

  const rows = await query<{
    id: number;
    status: OrderStatus;
    payment_status: PaymentStatus;
    customer_phone: string | null;
    total: number;
    promo_code: string | null;
  }>(
    "SELECT id, status, payment_status, customer_phone, total, promo_code FROM orders WHERE code = ? LIMIT 1",
    [code.toUpperCase()],
  );
  if (rows.length === 0) throw new HttpError("Pesanan tidak ditemukan.", 404);

  const order = rows[0];
  const cancelling = status === "dibatalkan" || status === "refund";
  const alreadyClosed = order.status === "dibatalkan" || order.status === "refund";
  const settings = await getSettings();
  const loyaltyRate = numberSetting(settings, "loyalty_rate", 1);
  const loyaltyMin = numberSetting(settings, "loyalty_min_spend", 0);
  const loyaltyPoints =
    status === "selesai" && order.customer_phone && loyaltyRate > 0
      ? Math.floor(Number(order.total) / 1000) * loyaltyRate
      : 0;
  const earnsLoyalty = loyaltyPoints > 0 && Number(order.total) >= loyaltyMin;

  await transaction(async (conn) => {
    if (cancelling && order.payment_status === "paid") {
      await restoreStock(conn, order.id);
      await conn.query("UPDATE orders SET payment_status = 'refunded' WHERE id = ?", [order.id]);
      await conn.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [order.id]);

      // Tarik poin yang sudah diberikan agar saldo pelanggan akurat.
      if (order.customer_phone) {
        const [earned] = (await conn.query(
          "SELECT COALESCE(SUM(points), 0) AS points FROM loyalty_points WHERE order_id = ?",
          [order.id],
        )) as [Array<{ points: number }>, unknown];
        const totalPoints = Number(earned[0]?.points ?? 0);
        if (totalPoints > 0) {
          await conn.query(
            "INSERT INTO loyalty_points (customer_phone, order_id, points, note) VALUES (?, ?, ?, 'Poin ditarik karena pembatalan')",
            [order.customer_phone, order.id, -totalPoints],
          );
        }
      }
    }

    await conn.query("UPDATE orders SET status = ? WHERE id = ?", [status, order.id]);
    await conn.query(
      `INSERT INTO order_status_history (order_id, status, actor, note) VALUES (?, ?, ?, ?)`,
      [order.id, status, actor, `Status diubah menjadi ${status}.`],
    );

    // Kembalikan kuota promo bila pesanan batal/refund (hanya sekali).
    if (cancelling && !alreadyClosed && order.promo_code) {
      await conn.query(
        "UPDATE promos SET used_count = GREATEST(used_count - 1, 0) WHERE code = ?",
        [order.promo_code],
      );
    }

    if (earnsLoyalty && order.customer_phone) {
      const [existing] = (await conn.query(
        "SELECT id FROM loyalty_points WHERE order_id = ? AND points > 0 LIMIT 1",
        [order.id],
      )) as [Array<{ id: number }>, unknown];
      if (existing.length === 0) {
        await conn.query(
          "INSERT INTO loyalty_points (customer_phone, order_id, points, note) VALUES (?, ?, ?, 'Poin dari pesanan selesai')",
          [order.customer_phone, order.id, loyaltyPoints],
        );
        await conn.query(
          `INSERT INTO order_status_history (order_id, status, actor, note) VALUES (?, 'selesai', 'sistem', ?)`,
          [order.id, `Poin loyalitas +${loyaltyPoints}.`],
        );
      }
    }
  });

  await recordAudit(actor, "order.status", "order", code, { status });
}

/** Kasir memverifikasi pembayaran → stok kelontong berkurang di sini (PRD aturan 2). */
export type ConfirmPaymentOptions = {
  cashReceived?: number;
  shiftId?: number | null;
};

export async function confirmPayment(
  code: string,
  actor: string,
  options: ConfirmPaymentOptions = {},
): Promise<void> {
  if (!hasDatabase()) throw new HttpError("Database belum dikonfigurasi.", 503);

  await transaction(async (conn) => {
    const [rows] = (await conn.query(
      "SELECT id, status, payment_status, total, payment_method, shift_id FROM orders WHERE code = ? LIMIT 1 FOR UPDATE",
      [code.toUpperCase()],
    )) as [
      Array<{
        id: number;
        status: OrderStatus;
        payment_status: PaymentStatus;
        total: number;
        payment_method: PaymentMethod;
        shift_id: number | null;
      }>,
      unknown,
    ];

    if (rows.length === 0) throw new HttpError("Pesanan tidak ditemukan.", 404);
    const order = rows[0];

    if (order.payment_status === "paid") return;
    if (order.status === "dibatalkan" || order.status === "refund") {
      throw new HttpError("Pesanan sudah dibatalkan.", 409);
    }

    const total = Number(order.total);
    let cashReceived: number | null = null;
    let changeDue: number | null = null;
    if (order.payment_method === "cash") {
      const counted = Math.round(Number(options.cashReceived));
      if (Number.isFinite(counted) && counted > 0) {
        if (counted < total) throw new HttpError("Uang diterima kurang dari total tagihan.", 400);
        cashReceived = counted;
        changeDue = counted - total;
      }
    }

    let shiftId = options.shiftId ?? order.shift_id ?? null;
    if (!shiftId) {
      const [shifts] = (await conn.query(
        `SELECT s.id FROM shifts s JOIN users u ON u.id = s.user_id
         WHERE u.username = ? AND s.status = 'open' ORDER BY s.id DESC LIMIT 1`,
        [actor],
      )) as [Array<{ id: number }>, unknown];
      shiftId = shifts[0]?.id ?? null;
    }

    const [items] = (await conn.query(
      `SELECT i.product_id, i.name, SUM(i.qty) AS qty
       FROM order_items i WHERE i.order_id = ? GROUP BY i.product_id, i.name`,
      [order.id],
    )) as [Array<{ product_id: number; name: string; qty: number }>, unknown];

    for (const item of items) {
      const [products] = (await conn.query(
        "SELECT id, name, track_stock, stock FROM products WHERE id = ? LIMIT 1",
        [item.product_id],
      )) as [Array<{ id: number; name: string; track_stock: number; stock: number }>, unknown];

      const product = products[0];
      if (!product || !product.track_stock) continue;

      const before = Number(product.stock);
      const qty = Number(item.qty);
      if (before < qty) {
        throw new HttpError(`Stok ${product.name} tidak cukup (tersisa ${before}).`, 409);
      }

      await conn.query(
        "UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [before - qty, product.id],
      );
      await conn.query(
        `INSERT INTO stock_movements (product_id, type, qty, before_qty, after_qty, reference, note, actor)
         VALUES (?, 'out', ?, ?, ?, ?, ?, ?)`,
        [product.id, qty, before, before - qty, code.toUpperCase(), "Terjual dari pesanan", actor],
      );
    }

    await conn.query(
      `UPDATE orders SET status = 'dibayar', payment_status = 'paid', paid_at = CURRENT_TIMESTAMP,
         confirmed_by = ?, shift_id = COALESCE(shift_id, ?) WHERE id = ?`,
      [actor, shiftId, order.id],
    );
    await conn.query(
      `INSERT INTO order_status_history (order_id, status, actor, note)
       VALUES (?, 'dibayar', ?, 'Pembayaran dikonfirmasi kasir.')`,
      [order.id, actor],
    );
    await conn.query(
      `UPDATE payments SET status = 'paid', cash_received = COALESCE(?, cash_received),
         change_due = COALESCE(?, change_due) WHERE order_id = ? AND status <> 'paid'`,
      [cashReceived, changeDue, order.id],
    );
  });

  await recordAudit(actor, "order.confirm_payment", "order", code);
}

export async function restoreStock(conn: DbConnection, orderId: number): Promise<void> {
  const [items] = (await conn.query(
    `SELECT i.product_id, SUM(i.qty) AS qty FROM order_items i
     WHERE i.order_id = ? GROUP BY i.product_id`,
    [orderId],
  )) as [Array<{ product_id: number; qty: number }>, unknown];

  for (const item of items) {
    const [products] = (await conn.query(
      "SELECT id, track_stock, stock FROM products WHERE id = ? LIMIT 1",
      [item.product_id],
    )) as [Array<{ id: number; track_stock: number; stock: number }>, unknown];

    const product = products[0];
    if (!product || !product.track_stock) continue;

    const before = Number(product.stock);
    const qty = Number(item.qty);
    await conn.query(
      "UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [before + qty, product.id],
    );
    await conn.query(
      `INSERT INTO stock_movements (product_id, type, qty, before_qty, after_qty, reference, note)
       VALUES (?, 'return', ?, ?, ?, 'refund', 'Stok dikembalikan karena pesanan dibatalkan')`,
      [product.id, qty, before, before + qty],
    );
  }
}


export async function recordAudit(
  actor: string,
  action: string,
  entity: string,
  entityId: string,
  meta: Record<string, unknown> = {},
): Promise<void> {
  if (!hasDatabase()) return;
  try {
    await execute(
      `INSERT INTO audit_logs (actor, action, entity, entity_id, meta_json) VALUES (?, ?, ?, ?, ?)`,
      [actor, action, entity, entityId, JSON.stringify(meta)],
    );
  } catch {
    // audit trail tidak boleh menggagalkan aksi utama
  }
}
