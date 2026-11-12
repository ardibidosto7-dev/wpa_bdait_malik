import { handleError, ok } from "@/lib/api";
import { buildReport } from "@/lib/reports";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    return ok(await buildReport(searchParams.get("from"), searchParams.get("to")));
  } catch (error) {
    return handleError(error);
  }
}
