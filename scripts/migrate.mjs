import { readFileSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { loadEnv, poolConfig } from "./env.mjs";

loadEnv();

const TABLES = [
  "audit_logs",
  "loyalty_points",
  "refund_requests",
  "promos",
  "shifts",
  "stock_movements",
  "payments",
  "order_status_history",
  "order_items",
  "orders",
  "tables",
  "product_option_values",
  "product_options",
  "products",
  "categories",
  "users",
  "settings",
];

// Kolom yang ditambahkan setelah rilis awal; CREATE TABLE IF NOT EXISTS tidak
// menambah kolom ke tabel lama, jadi kita sinkronkan manual di sini.
const COLUMNS = [
  ["products", "cost", "ALTER TABLE products ADD COLUMN cost INT UNSIGNED NOT NULL DEFAULT 0 AFTER price"],
  ["products", "barcode", "ALTER TABLE products ADD COLUMN barcode VARCHAR(64) NULL AFTER sku"],
  ["orders", "confirmed_by", "ALTER TABLE orders ADD COLUMN confirmed_by VARCHAR(40) NULL AFTER payment_status"],
  ["orders", "shift_id", "ALTER TABLE orders ADD COLUMN shift_id BIGINT UNSIGNED NULL AFTER promo_code"],
  ["payments", "cash_received", "ALTER TABLE payments ADD COLUMN cash_received INT UNSIGNED NULL AFTER amount"],
  ["payments", "change_due", "ALTER TABLE payments ADD COLUMN change_due INT UNSIGNED NULL AFTER cash_received"],
  ["payments", "note", "ALTER TABLE payments ADD COLUMN note VARCHAR(160) NULL AFTER reference"],
  ["promos", "starts_at", "ALTER TABLE promos ADD COLUMN starts_at TIMESTAMP NULL AFTER min_spend"],
  ["promos", "ends_at", "ALTER TABLE promos ADD COLUMN ends_at TIMESTAMP NULL AFTER starts_at"],
  ["promos", "usage_limit", "ALTER TABLE promos ADD COLUMN usage_limit INT NOT NULL DEFAULT 0 AFTER ends_at"],
  ["promos", "used_count", "ALTER TABLE promos ADD COLUMN used_count INT NOT NULL DEFAULT 0 AFTER usage_limit"],
  ["loyalty_points", "order_id", "ALTER TABLE loyalty_points ADD COLUMN order_id BIGINT UNSIGNED NULL AFTER customer_phone"],
];

const INDEXES = [
  ["loyalty_points", "idx_loyalty_order", "ALTER TABLE loyalty_points ADD KEY idx_loyalty_order (order_id)"],
  ["refund_requests", "idx_refunds_order", "ALTER TABLE refund_requests ADD KEY idx_refunds_order (order_id)"],
];

async function syncColumns(connection) {
  let added = 0;
  for (const [table, column, ddl] of COLUMNS) {
    const [rows] = await connection.query(
      `SELECT 1 FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
      [table, column],
    );
    if (rows.length === 0) {
      await connection.query(ddl);
      added += 1;
      console.log(`  + kolom ${table}.${column}`);
    }
  }

  for (const [table, index, ddl] of INDEXES) {
    const [rows] = await connection.query(
      `SELECT 1 FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
      [table, index],
    );
    if (rows.length === 0) {
      await connection.query(ddl);
      added += 1;
      console.log(`  + indeks ${table}.${index}`);
    }
  }

  return added;
}

async function main() {
  const fresh = process.argv.includes("--fresh");
  const config = poolConfig();

  console.log(`→ Menghubungkan ke ${config.host}:${config.port}/${config.database}`);
  const connection = await mysql.createConnection(config);

  try {
    if (fresh) {
      console.log("⚠ Menghapus seluruh tabel (--fresh)…");
      await connection.query("SET FOREIGN_KEY_CHECKS = 0");
      for (const table of TABLES) {
        await connection.query(`DROP TABLE IF EXISTS \`${table}\``);
      }
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    }

    const schemaPath = path.join(process.cwd(), "db", "schema.sql");
    const sql = readFileSync(schemaPath, "utf8");
    const statements = sql
      .split(/;\s*$/m)
      .map((statement) => statement.trim())
      .filter(Boolean);

    let created = 0;
    for (const statement of statements) {
      await connection.query(statement);
      created += 1;
    }

    console.log(`✓ ${created} statement skema dijalankan. Tabel siap digunakan.`);

    const added = await syncColumns(connection);
    console.log(
      added > 0
        ? `✓ ${added} kolom/indeks baru disinkronkan ke tabel lama.`
        : "✓ Skema sudah mutakhir.",
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("✖ Migrasi gagal:", error.message);
  process.exit(1);
});
