import { handleError, ok, readJson } from "@/lib/api";
import { previewPromo } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!rateLimit(`promo:${clientIp(request)}`, 30, 60 * 1000)) {
      return ok({ valid: false, code: "", discount: 0, reason: "Terlalu banyak percobaan. Tunggu sebentar." });
    }
    const body = await readJson<{ code?: string; subtotal?: number }>(request);
    const preview = await previewPromo(body.code ?? "", Math.max(0, Number(body.subtotal) || 0));
    return ok(preview);
  } catch (error) {
    return handleError(error);
  }
}
