import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { databaseConfig, loadEnv } from "./env.mjs";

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

async function main() {
  const fresh = process.argv.includes("--fresh");
  const client = new Client(databaseConfig());
  await client.connect();

  try {
    if (fresh) {
      console.log("⚠ Menghapus seluruh tabel (--fresh)…");
      for (const table of TABLES) {
        await client.query(`DROP TABLE IF EXISTS "${table}"`);
      }
    }

    const schemaPath = path.join(process.cwd(), "db", "schema.sql");
    const statements = readFileSync(schemaPath, "utf8")
      .replace(/^--.*$/gm, "")
      .split(";")
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await client.query(statement);
    }

    console.log(`✓ ${statements.length} statement skema dijalankan. Tabel siap digunakan.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("✖ Migrasi gagal:", error.message);
  process.exit(1);
});
