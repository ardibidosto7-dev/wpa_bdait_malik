import { HttpError, handleError, ok } from "@/lib/api";
import { getSessionUser, hasRole } from "@/lib/auth";
import { confirmPayment } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const user = await getSessionUser();
    if (!hasRole(user, ["kasir", "admin"])) {
      throw new HttpError("Butuh akses kasir atau admin.", 401);
    }

    let cashReceived: number | undefined;
    try {
      const body = (await request.json()) as { cashReceived?: number };
      const parsed = Number(body.cashReceived);
      if (Number.isFinite(parsed) && parsed > 0) cashReceived = parsed;
    } catch {
      // tanpa body: konfirmasi biasa
    }

    const { code } = await params;
    await confirmPayment(code, user!.username, { cashReceived });
    return ok({ code: code.toUpperCase(), paymentStatus: "paid" });
  } catch (error) {
    return handleError(error);
  }
}
