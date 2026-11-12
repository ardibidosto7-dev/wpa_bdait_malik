import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const FILES = [".env.local", ".env", ".env.development.local"];

/** Parser .env sederhana tanpa dependensi tambahan. */
export function loadEnv() {
  for (const file of FILES) {
    const fullPath = path.join(process.cwd(), file);
    if (!existsSync(fullPath)) continue;

    const content = readFileSync(fullPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const separator = line.indexOf("=");
      if (separator === -1) continue;

      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      } else {
        const comment = value.indexOf(" #");
        if (comment !== -1) value = value.slice(0, comment).trim();
      }

      if (!(key in process.env)) process.env[key] = value;
    }
  }

  if (!hasDatabaseEnv()) {
    console.error(
      "✖ Kredensial database tidak ditemukan.\n" +
        "  Isi DATABASE_URL (satu baris) ATAU DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD\n" +
        "  di .env.local. Contoh lengkap ada di .env.example.",
    );
    process.exit(1);
  }
}

export function hasDatabaseEnv() {
  return Boolean(process.env.DATABASE_URL?.trim() || process.env.DB_HOST?.trim());
}

function flag(value) {
  return value === "true" || value === "1";
}

/**
 * Mendukung dua format kredensial:
 * 1. DATABASE_URL  → mysql://user:pass@host:port/database?ssl=...
 * 2. DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD (ramah shared hosting,
 *    karena password dengan karakter khusus tidak perlu di-URL-encode).
 */
export function databaseConfig() {
  const raw = process.env.DATABASE_URL?.trim();

  if (raw) {
    const url = new URL(raw);
    const sslParam = url.searchParams.get("ssl");
    const sslEnabled =
      flag(sslParam) || (sslParam?.startsWith("{") ?? false) || url.hostname.endsWith(".tidbcloud.com");
    const tls =
      sslEnabled && sslParam !== "false"
        ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
        : undefined;

    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ""),
      ssl: tls,
      multipleStatements: false,
      charset: "utf8mb4",
    };
  }

  const host = process.env.DB_HOST?.trim();
  if (!host) throw new Error("DB_HOST belum diatur");

  const sslMode = (process.env.DB_SSL ?? "").trim().toLowerCase();
  const sslEnabled = flag(sslMode) || sslMode === "allow-unauthorized";

  return {
    host,
    port: Number(process.env.DB_PORT?.trim() || 3306),
    user: process.env.DB_USER?.trim() ?? "",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME?.trim() ?? "",
    ssl: sslEnabled
      ? { minVersion: "TLSv1.2", rejectUnauthorized: sslMode !== "allow-unauthorized" }
      : undefined,
    multipleStatements: false,
    charset: "utf8mb4",
  };
}

/** Nama lama yang masih dipakai scripts/migrate.mjs & scripts/seed.mjs. */
export function poolConfig() {
  return databaseConfig();
}
