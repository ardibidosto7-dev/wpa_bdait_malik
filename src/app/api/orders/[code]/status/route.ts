import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { getSessionUser, hasRole } from "@/lib/auth";
import { updateOrderStatus } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { status?: OrderStatus };

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await getSessionUser();
    if (!hasRole(user, ["kasir", "admin"])) {
      throw new HttpError("Butuh akses kasir atau admin.", 401);
    }

    const { code } = await params;
    const body = await readJson<Body>(request);
    if (!body.status) throw new HttpError("Status wajib diisi.", 400);

    await updateOrderStatus(code, body.status, user!.username);
    return ok({ code: code.toUpperCase(), status: body.status });
  } catch (error) {
    return handleError(error);
  }
}
