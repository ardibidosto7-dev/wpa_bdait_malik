// Modul khusus server — jangan diimpor dari komponen client.
import { Pool, types, type PoolClient } from "pg";

type GlobalWithPool = typeof globalThis & { __bdmPool?: Pool };

type DbExecutionResult = {
  affectedRows: number;
  insertId: number;
};

type DbRows<T> = T[] & DbExecutionResult;

export type DbConnection = {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<[DbRows<T>, undefined]>;
};

const globalForPool = globalThis as GlobalWithPool;
const DEFAULT_LIMIT = 5;

types.setTypeParser(20, (value) => Number(value));

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool {
  if (!globalForPool.__bdmPool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) throw new Error("DATABASE_URL belum diatur");
    globalForPool.__bdmPool = new Pool({
      connectionString,
      max: DEFAULT_LIMIT,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForPool.__bdmPool;
}

function toPostgresPlaceholders(sql: string): string {
  let result = "";
  let parameterIndex = 0;
  let quote: "'" | '"' | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql[index];
    if (quote) {
      result += character;
      if (character === quote) {
        if (sql[index + 1] === quote) {
          result += sql[index + 1];
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
      result += character;
    } else if (character === "`") {
      result += '"';
    } else if (character === "?") {
      parameterIndex += 1;
      result += `$${parameterIndex}`;
    } else {
      result += character;
    }
  }

  return result.replace(/\bIN\s*\(\s*(\$\d+)\s*\)/gi, "= ANY($1)");
}

function insertReturningId(sql: string): string {
  const match = /^\s*INSERT\s+INTO\s+([a-z_][a-z0-9_]*)/i.exec(sql);
  if (!match || match[1].toLowerCase() === "settings" || /\bRETURNING\b/i.test(sql)) {
    return sql;
  }
  return `${sql.trim().replace(/;$/, "")} RETURNING id`;
}

async function run(
  client: Pool | PoolClient,
  sql: string,
  params: unknown[] = [],
  returnInsertedId = false,
): Promise<DbExecutionResult & { rows: Record<string, unknown>[] }> {
  const statement = toPostgresPlaceholders(
    returnInsertedId ? insertReturningId(sql) : sql,
  );
  const result = await client.query(statement, params);
  const rows = result.rows as (Record<string, unknown>[] & DbExecutionResult);
  Object.assign(rows, {
    affectedRows: result.rowCount ?? 0,
    insertId: Number(rows[0]?.id ?? 0),
  });
  return {
    rows,
    affectedRows: result.rowCount ?? 0,
    insertId: Number(rows[0]?.id ?? 0),
  };
}

/** SELECT → array baris. */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await run(getPool(), sql, params);
  return result.rows as T[];
}

/** INSERT/UPDATE/DELETE → jumlah baris terdampak dan ID baru bila ada. */
export async function execute(sql: string, params: unknown[] = []): Promise<DbExecutionResult> {
  const result = await run(getPool(), sql, params, true);
  return {
    affectedRows: result.affectedRows,
    insertId: result.insertId,
  };
}

export async function transaction<T>(fn: (conn: DbConnection) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  const connection: DbConnection = {
    async query<R = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<[DbRows<R>, undefined]> {
      const result = await run(client, sql, params, true);
      return [result.rows as DbRows<R>, undefined];
    },
  };

  try {
    await client.query("BEGIN");
    const result = await fn(connection);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The connection may already be closed.
    }
    throw error;
  } finally {
    client.release();
  }
}
