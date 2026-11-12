import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { decideRefund } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const refundId = Number(id);
    if (!Number.isInteger(refundId)) throw new HttpError("ID refund tidak valid.", 400);
    const body = await readJson<{ decision?: "disetujui" | "ditolak"; note?: string }>(request);
    if (body.decision !== "disetujui" && body.decision !== "ditolak") {
      throw new HttpError("Keputusan refund tidak valid.", 400);
    }
    await decideRefund(refundId, body.decision, body.note ?? "", user.username);
    return ok({ id: refundId, decision: body.decision });
  } catch (error) {
    return handleError(error);
  }
}
