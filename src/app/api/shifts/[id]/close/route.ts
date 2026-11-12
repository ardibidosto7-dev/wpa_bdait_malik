import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { closeShift, listShifts } from "@/lib/shifts";
import { hasDatabase, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireStaff();
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isInteger(shiftId)) throw new HttpError("ID shift tidak valid.", 400);

    if (!hasDatabase()) throw new HttpError("Database belum dikonfigurasi.", 503);
    const rows = await query<{ user_id: number }>("SELECT user_id FROM shifts WHERE id = ? LIMIT 1", [
      shiftId,
    ]);
    if (rows.length === 0) throw new HttpError("Shift tidak ditemukan.", 404);
    if (Number(rows[0].user_id) !== user.id && user.role !== "admin") {
      throw new HttpError("Hanya pemilik shift atau admin yang bisa menutup shift ini.", 403);
    }

    const body = await readJson<{ closingCash?: number }>(request);
    const closed = await closeShift(shiftId, Number(body.closingCash ?? 0), user.username);
    return ok(closed);
  } catch (error) {
    return handleError(error);
  }
}
