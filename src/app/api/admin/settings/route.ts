import { handleError, ok, readJson } from "@/lib/api";
import { listSettings, updateSettings } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listSettings());
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<Record<string, unknown>>(request);
    return ok(await updateSettings(body, user.username));
  } catch (error) {
    return handleError(error);
  }
}
