import { execute, hasDatabase, query } from "./db";
import { HttpError } from "./api";
import { recordAudit } from "./orders";
import type { Shift, ShiftSummary } from "./types";

type ShiftRow = {
  id: number;
  user_id: number;
  user_name: string;
  status: "open" | "closed";
  opening_cash: number;
  closing_cash: number | null;
  expected_cash: number | null;
  difference: number | null;
  opened_at: Date;
  closed_at: Date | null;
};

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  return new Date(value).toISOString();
}

function mapShift(row: ShiftRow): Shift {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    status: row.status,
    openingCash: Number(row.opening_cash),
    closingCash: row.closing_cash === null ? null : Number(row.closing_cash),
    expectedCash: row.expected_cash === null ? null : Number(row.expected_cash),
    difference: row.difference === null ? null : Number(row.difference),
    openedAt: toIso(row.opened_at)!,
    closedAt: toIso(row.closed_at),
  };
}

function requireDb(): void {
  if (!hasDatabase()) {
    throw new HttpError(
      "Database belum dikonfigurasi. Isi DB_HOST atau DATABASE_URL lalu jalankan db:migrate dan db:seed.",
      503,
    );
  }
}

export async function listShifts(userId?: number, limit = 20): Promise<Shift[]> {
  if (!hasDatabase()) return [];
  const rows = await query<ShiftRow>(
    `SELECT s.id, s.user_id, u.name AS user_name, s.status, s.opening_cash, s.closing_cash,
            s.expected_cash, s.difference, s.opened_at, s.closed_at
     FROM shifts s JOIN users u ON u.id = s.user_id
     ${userId ? "WHERE s.user_id = ?" : ""}
     ORDER BY s.id DESC LIMIT ?`,
    userId ? [userId, Math.min(Math.max(limit, 1), 100)] : [Math.min(Math.max(limit, 1), 100)],
  );
  return rows.map(mapShift);
}

export async function getOpenShift(userId: number): Promise<Shift | null> {
  if (!hasDatabase()) return null;
  const rows = await query<ShiftRow>(
    `SELECT s.id, s.user_id, u.name AS user_name, s.status, s.opening_cash, s.closing_cash,
            s.expected_cash, s.difference, s.opened_at, s.closed_at
     FROM shifts s JOIN users u ON u.id = s.user_id
     WHERE s.user_id = ? AND s.status = 'open'
     ORDER BY s.id DESC LIMIT 1`,
    [userId],
  );
  return rows.length > 0 ? mapShift(rows[0]) : null;
}

export async function openShift(userId: number, openingCash: number, actor: string): Promise<Shift> {
  requireDb();
  const existing = await getOpenShift(userId);
  if (existing) throw new HttpError("Masih ada shift terbuka. Tutup shift dulu.", 409);

  const cash = Math.max(0, Math.round(Number(openingCash) || 0));
  await execute("INSERT INTO shifts (user_id, status, opening_cash) VALUES (?, 'open', ?)", [
    userId,
    cash,
  ]);
  await recordAudit(actor, "shift.open", "shift", String(userId), { openingCash: cash });

  const shift = await getOpenShift(userId);
  if (!shift) throw new HttpError("Shift gagal dibuka.", 500);
  return shift;
}

type ShiftOrderRow = {
  orders: number;
  cash_sales: number | null;
  transfer_sales: number | null;
  refunds: number | null;
};

export async function getShiftSummary(shift: Shift): Promise<ShiftSummary> {
  if (!hasDatabase()) {
    return {
      orders: 0,
      cashSales: 0,
      transferSales: 0,
      refunds: 0,
      expectedCash: shift.openingCash,
    };
  }

  const [row] = await query<ShiftOrderRow>(
    `SELECT COUNT(DISTINCT o.id) AS orders,
            SUM(CASE WHEN p.method = 'cash' AND p.status = 'paid' THEN p.amount ELSE 0 END) AS cash_sales,
            SUM(CASE WHEN p.method = 'transfer' AND p.status = 'paid' THEN p.amount ELSE 0 END) AS transfer_sales,
            SUM(CASE WHEN p.method = 'cash' AND p.status = 'refunded' THEN p.amount ELSE 0 END) AS refunds
     FROM orders o LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.shift_id = ?`,
    [shift.id],
  );

  const cashSales = Number(row?.cash_sales ?? 0);
  const refunds = Number(row?.refunds ?? 0);
  const expectedCash = shift.openingCash + cashSales - refunds;

  return {
    orders: Number(row?.orders ?? 0),
    cashSales,
    transferSales: Number(row?.transfer_sales ?? 0),
    refunds,
    expectedCash,
  };
}

export async function closeShift(
  shiftId: number,
  closingCash: number,
  actor: string,
): Promise<Shift> {
  requireDb();
  const rows = await query<ShiftRow>(
    `SELECT s.id, s.user_id, u.name AS user_name, s.status, s.opening_cash, s.closing_cash,
            s.expected_cash, s.difference, s.opened_at, s.closed_at
     FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id = ? LIMIT 1`,
    [shiftId],
  );
  if (rows.length === 0) throw new HttpError("Shift tidak ditemukan.", 404);
  const shift = mapShift(rows[0]);
  if (shift.status === "closed") throw new HttpError("Shift sudah ditutup.", 409);

  const summary = await getShiftSummary(shift);
  const counted = Math.max(0, Math.round(Number(closingCash) || 0));
  const difference = counted - summary.expectedCash;

  await execute(
    `UPDATE shifts SET status = 'closed', closing_cash = ?, expected_cash = ?, difference = ?,
       closed_at = UTC_TIMESTAMP() WHERE id = ?`,
    [counted, summary.expectedCash, difference, shiftId],
  );
  await recordAudit(actor, "shift.close", "shift", String(shiftId), {
    counted,
    expected: summary.expectedCash,
    difference,
  });

  const updated = await query<ShiftRow>(
    `SELECT s.id, s.user_id, u.name AS user_name, s.status, s.opening_cash, s.closing_cash,
            s.expected_cash, s.difference, s.opened_at, s.closed_at
     FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id = ? LIMIT 1`,
    [shiftId],
  );
  return mapShift(updated[0]);
}
