import { HttpError, handleError, ok } from "@/lib/api";
import { getSessionUser, hasRole } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!hasRole(user, ["admin", "kasir"])) {
      throw new HttpError("Butuh akses admin atau kasir.", 401);
    }
    const summary = await getDashboardSummary();
    return ok(summary, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
