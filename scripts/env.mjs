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
      "✖ URL database Neon tidak ditemukan.\n" +
        "  Isi DATABASE_URL atau DATABASE_URL_UNPOOLED di .env.local. Contoh ada di .env.example.",
    );
    process.exit(1);
  }
}

export function hasDatabaseEnv() {
  return Boolean(process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL?.trim());
}

export function databaseConfig() {
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL belum diatur");
  return { connectionString };
}
