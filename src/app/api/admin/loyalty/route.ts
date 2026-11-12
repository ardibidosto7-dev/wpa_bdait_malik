import { handleError, ok, readJson } from "@/lib/api";
import { adjustLoyalty } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<{ phone?: string; points?: number; note?: string }>(request);
    await adjustLoyalty(body, user.username);
    return ok({ phone: body.phone, points: body.points });
  } catch (error) {
    return handleError(error);
  }
}
