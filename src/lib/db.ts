// Modul khusus server — jangan diimpor dari komponen client.
import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";

type GlobalWithPool = typeof globalThis & { __bdmPool?: Pool };

const globalForPool = globalThis as GlobalWithPool;

const DEFAULT_LIMIT = 5;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim() || process.env.DB_HOST?.trim());
}

function buildConfig() {
  const raw = process.env.DATABASE_URL?.trim();
  let host: string;
  let port: number;
  let user: string;
  let password: string;
  let database: string;
  let ssl: { minVersion: "TLSv1.2"; rejectUnauthorized: boolean } | undefined;

  if (raw) {
    const url = new URL(raw);
    const sslParam = url.searchParams.get("ssl");
    const sslEnabled =
      sslParam === "true" ||
      sslParam === "1" ||
      (sslParam?.startsWith("{") ?? false) ||
      url.hostname.endsWith(".tidbcloud.com");

    host = url.hostname;
    port = url.port ? Number(url.port) : 3306;
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
    database = url.pathname.replace(/^\//, "");
    ssl =
      sslEnabled && sslParam !== "false"
        ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
        : undefined;
  } else {
    host = process.env.DB_HOST?.trim() ?? "";
    if (!host) throw new Error("DATABASE_URL atau DB_HOST belum diatur");

    const sslMode = (process.env.DB_SSL ?? "").trim().toLowerCase();
    const sslEnabled =
      sslMode === "true" || sslMode === "1" || sslMode === "allow-unauthorized";

    port = Number(process.env.DB_PORT?.trim() || 3306);
    user = process.env.DB_USER?.trim() ?? "";
    password = process.env.DB_PASSWORD ?? "";
    database = process.env.DB_NAME?.trim() ?? "";
    ssl = sslEnabled
      ? { minVersion: "TLSv1.2", rejectUnauthorized: sslMode !== "allow-unauthorized" }
      : undefined;
  }

  return {
    host,
    port,
    user,
    password,
    database,
    ssl,
    waitForConnections: true,
    connectionLimit: DEFAULT_LIMIT,
    maxIdle: DEFAULT_LIMIT,
    idleTimeout: 60_000,
    queueLimit: 0,
    enableKeepAlive: true,
    charset: "utf8mb4",
    timezone: "Z",
  };
}

export function getPool(): Pool {
  if (!globalForPool.__bdmPool) {
    globalForPool.__bdmPool = mysql.createPool(buildConfig());
  }
  return globalForPool.__bdmPool;
}

/** SELECT → array baris. */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await getPool().query(sql, params);
  return rows as T[];
}

/** INSERT/UPDATE/DELETE → ResultSetHeader. */
export async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await getPool().query(sql, params);
  return result as ResultSetHeader;
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // abaikan: koneksi mungkin sudah putus
    }
    throw error;
  } finally {
    conn.release();
  }
}
