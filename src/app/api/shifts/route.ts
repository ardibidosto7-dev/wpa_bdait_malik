import { handleError, ok, readJson } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { getOpenShift, getShiftSummary, listShifts, openShift } from "@/lib/shifts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireStaff();
    const [current, history] = await Promise.all([
      getOpenShift(user.id),
      listShifts(user.role === "admin" ? undefined : user.id, 20),
    ]);
    const summary = current ? await getShiftSummary(current) : null;
    return ok({ current, summary, history });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireStaff();
    const body = await readJson<{ openingCash?: number }>(request);
    const shift = await openShift(user.id, Number(body.openingCash ?? 0), user.username);
    return ok(shift, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
