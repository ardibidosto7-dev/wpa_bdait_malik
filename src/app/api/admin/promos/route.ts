import { handleError, ok, readJson } from "@/lib/api";
import { listPromos, savePromo } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listPromos());
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<Parameters<typeof savePromo>[0]>(request);
    await savePromo(body, user.username);
    return ok(await listPromos(), { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
