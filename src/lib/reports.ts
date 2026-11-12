import { hasDatabase, query } from "./db";
import type { ReportBucket, ReportData } from "./types";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(value: string | null | undefined): { y: number; m: number; d: number } | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return { y, m, d };
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveRange(fromParam?: string | null, toParam?: string | null) {
  const nowWib = new Date(Date.now() + WIB_OFFSET_MS);
  const today = { y: nowWib.getUTCFullYear(), m: nowWib.getUTCMonth() + 1, d: nowWib.getUTCDate() };

  const to = parseDate(toParam) ?? today;
  const fromDefault = new Date(Date.UTC(to.y, to.m - 1, to.d) - 6 * DAY_MS);
  const from = parseDate(fromParam) ?? {
    y: fromDefault.getUTCFullYear(),
    m: fromDefault.getUTCMonth() + 1,
    d: fromDefault.getUTCDate(),
  };

  const startWib = Date.UTC(from.y, from.m - 1, from.d);
  const endWib = Date.UTC(to.y, to.m - 1, to.d) + DAY_MS;

  const startUtc = new Date(startWib - WIB_OFFSET_MS);
  const endUtc = new Date(endWib - WIB_OFFSET_MS);

  const label = `${formatDate(new Date(startWib))} – ${formatDate(new Date(endWib - DAY_MS))}`;

  return {
    from: formatDate(new Date(startWib)),
    to: formatDate(new Date(endWib - DAY_MS)),
    label,
    startSql: startUtc.toISOString().slice(0, 19).replace("T", " "),
    endSql: endUtc.toISOString().slice(0, 19).replace("T", " "),
  };
}

type TotalsRow = {
  revenue: number | null;
  orders: number | null;
  discount: number | null;
  tax: number | null;
  service: number | null;
  delivery: number | null;
};

type BucketRow = { label: string | null; amount: number | null; count: number | null };

type ProductRow = { name: string; qty: number; revenue: number };

const EMPTY: ReportData = {
  range: { from: "", to: "", label: "" },
  totals: {
    revenue: 0,
    orders: 0,
    average: 0,
    cafeRevenue: 0,
    tokoRevenue: 0,
    discount: 0,
    tax: 0,
    service: 0,
    delivery: 0,
    grossProfit: 0,
  },
  daily: [],
  bySection: [],
  byCategory: [],
  byPayment: [],
  byCashier: [],
  topProducts: [],
  lowStock: [],
  pendingRefunds: 0,
  statusCounts: [],
};

export async function buildReport(fromParam?: string | null, toParam?: string | null): Promise<ReportData> {
  const range = resolveRange(fromParam, toParam);
  const base: ReportData = {
    ...EMPTY,
    range: { from: range.from, to: range.to, label: range.label },
  };
  if (!hasDatabase()) return base;

  const params = [range.startSql, range.endSql];
  const paidFilter = `o.paid_at >= ? AND o.paid_at < ? AND o.payment_status = 'paid'
                      AND o.status NOT IN ('dibatalkan','refund')`;

  const [
    totalsRows,
    dailyRows,
    sectionRows,
    categoryRows,
    paymentRows,
    cashierRows,
    productRows,
    profitRows,
    lowStock,
    pending,
    statusRows,
  ] = await Promise.all([
    query<TotalsRow>(
      `SELECT SUM(o.total) AS revenue, COUNT(*) AS orders, SUM(o.discount) AS discount,
              SUM(o.tax) AS tax, SUM(o.service_fee) AS service, SUM(o.delivery_fee) AS delivery
       FROM orders o WHERE ${paidFilter}`,
      params,
    ),
    query<{ day: string | Date; amount: number | null; count: number }>(
      `SELECT (o.paid_at AT TIME ZONE 'Asia/Jakarta')::date AS day, SUM(o.total) AS amount, COUNT(*) AS count
       FROM orders o WHERE ${paidFilter}
       GROUP BY day ORDER BY day ASC`,
      params,
    ),
    query<BucketRow>(
      `SELECT i.section AS label, SUM(i.line_total) AS amount, COUNT(DISTINCT o.id) AS count
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE ${paidFilter} GROUP BY i.section`,
      params,
    ),
    query<BucketRow>(
      `SELECT COALESCE(c.name, 'Tanpa kategori') AS label, SUM(i.line_total) AS amount,
              COUNT(DISTINCT o.id) AS count
       FROM order_items i
       JOIN orders o ON o.id = i.order_id
       LEFT JOIN products p ON p.id = i.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${paidFilter} GROUP BY COALESCE(c.name, 'Tanpa kategori') ORDER BY amount DESC`,
      params,
    ),
    query<BucketRow>(
      `SELECT o.payment_method AS label, SUM(o.total) AS amount, COUNT(*) AS count
       FROM orders o WHERE ${paidFilter} GROUP BY o.payment_method`,
      params,
    ),
    query<BucketRow>(
      `SELECT COALESCE(o.confirmed_by, 'Online / pelanggan') AS label, SUM(o.total) AS amount,
              COUNT(*) AS count
       FROM orders o WHERE ${paidFilter} GROUP BY COALESCE(o.confirmed_by, 'Online / pelanggan')
       ORDER BY amount DESC`,
      params,
    ),
    query<ProductRow>(
      `SELECT i.name, SUM(i.qty) AS qty, SUM(i.line_total) AS revenue
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE ${paidFilter} GROUP BY i.name ORDER BY qty DESC LIMIT 10`,
      params,
    ),
    query<{ profit: number | null }>(
      `SELECT SUM((i.unit_price - COALESCE(p.cost, 0)) * i.qty) AS profit
       FROM order_items i JOIN orders o ON o.id = i.order_id
       LEFT JOIN products p ON p.id = i.product_id
       WHERE ${paidFilter}`,
      params,
    ),
    query<{ name: string; stock: number; min_stock: number }>(
      `SELECT name, stock, min_stock FROM products
       WHERE archived = 0 AND track_stock = 1 AND stock <= min_stock
       ORDER BY stock ASC LIMIT 20`,
    ),
    query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM refund_requests WHERE status = 'menunggu'",
    ),
    query<{ status: string; count: number }>(
      `SELECT status, COUNT(*) AS count FROM orders
       WHERE created_at >= ? AND created_at < ? GROUP BY status`,
      params,
    ),
  ]);

  const totalsRow = totalsRows[0];
  const revenue = Number(totalsRow?.revenue ?? 0);
  const orders = Number(totalsRow?.orders ?? 0);

  const sectionMap = new Map(
    sectionRows.map((row) => [row.label ?? "cafe", Number(row.amount ?? 0)]),
  );

  const mapBucket = (row: BucketRow): ReportBucket => ({
    label: row.label ?? "-",
    amount: Number(row.amount ?? 0),
    count: Number(row.count ?? 0),
  });

  return {
    ...base,
    totals: {
      revenue,
      orders,
      average: orders > 0 ? Math.round(revenue / orders) : 0,
      cafeRevenue: sectionMap.get("cafe") ?? 0,
      tokoRevenue: sectionMap.get("kelontong") ?? 0,
      discount: Number(totalsRow?.discount ?? 0),
      tax: Number(totalsRow?.tax ?? 0),
      service: Number(totalsRow?.service ?? 0),
      delivery: Number(totalsRow?.delivery ?? 0),
      grossProfit: Number(profitRows[0]?.profit ?? 0),
    },
    daily: dailyRows.map((row) => ({
      label: String(row.day).slice(0, 10),
      amount: Number(row.amount ?? 0),
      count: Number(row.count ?? 0),
    })),
    bySection: sectionRows.map((row) => ({
      label: row.label === "kelontong" ? "Kelontong" : "Cafe",
      amount: Number(row.amount ?? 0),
      count: Number(row.count ?? 0),
    })),
    byCategory: categoryRows.map(mapBucket),
    byPayment: paymentRows.map((row) =>
      mapBucket({ ...row, label: row.label === "cash" ? "Tunai" : "Transfer" }),
    ),
    byCashier: cashierRows.map(mapBucket),
    topProducts: productRows.map((row) => ({
      name: row.name,
      qty: Number(row.qty),
      revenue: Number(row.revenue),
    })),
    lowStock: lowStock.map((row) => ({
      name: row.name,
      stock: Number(row.stock),
      minStock: Number(row.min_stock),
    })),
    pendingRefunds: Number(pending[0]?.count ?? 0),
    statusCounts: statusRows.map((row) => ({ status: row.status, count: Number(row.count) })),
  };
}

function rupiah(value: number): string {
  return String(Math.round(value));
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvRows(rows: (string | number)[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function reportToCsv(report: ReportData): string {
  const lines: string[] = [];
  lines.push(csvRows([["Laporan penjualan cafe bdait malik"]]));
  lines.push(csvRows([["Periode", report.range.label]]));
  lines.push("");
  lines.push(csvRows([["Ringkasan", "Nilai"]]));
  lines.push(
    csvRows([
      ["Omzet", rupiah(report.totals.revenue)],
      ["Jumlah pesanan", report.totals.orders],
      ["Rata-rata transaksi", rupiah(report.totals.average)],
      ["Omzet cafe", rupiah(report.totals.cafeRevenue)],
      ["Omzet kelontong", rupiah(report.totals.tokoRevenue)],
      ["Total diskon", rupiah(report.totals.discount)],
      ["Pajak", rupiah(report.totals.tax)],
      ["Biaya layanan", rupiah(report.totals.service)],
      ["Ongkir", rupiah(report.totals.delivery)],
      ["Estimasi laba kotor", rupiah(report.totals.grossProfit)],
    ]),
  );
  lines.push("");
  lines.push(csvRows([["Tanggal", "Omzet", "Pesanan"]]));
  for (const row of report.daily) lines.push(csvRows([[row.label, rupiah(row.amount), row.count]]));
  lines.push("");
  lines.push(csvRows([["Kategori", "Omzet", "Pesanan"]]));
  for (const row of report.byCategory) lines.push(csvRows([[row.label, rupiah(row.amount), row.count]]));
  lines.push("");
  lines.push(csvRows([["Metode bayar", "Omzet", "Pesanan"]]));
  for (const row of report.byPayment) lines.push(csvRows([[row.label, rupiah(row.amount), row.count]]));
  lines.push("");
  lines.push(csvRows([["Kasir", "Omzet", "Pesanan"]]));
  for (const row of report.byCashier) lines.push(csvRows([[row.label, rupiah(row.amount), row.count]]));
  lines.push("");
  lines.push(csvRows([["Produk terlaris", "Qty", "Omzet"]]));
  for (const row of report.topProducts) lines.push(csvRows([[row.name, row.qty, rupiah(row.revenue)]]));
  lines.push("");
  lines.push(csvRows([["Stok menipis", "Stok", "Minimum"]]));
  for (const row of report.lowStock) lines.push(csvRows([[row.name, row.stock, row.minStock]]));

  return `\uFEFF${lines.join("\r\n")}`;
}
