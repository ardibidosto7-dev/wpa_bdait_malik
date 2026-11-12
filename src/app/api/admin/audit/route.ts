import { handleError, ok } from "@/lib/api";
import { listAuditLogs } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    return ok(await listAuditLogs(Number(searchParams.get("limit") ?? 80)));
  } catch (error) {
    return handleError(error);
  }
}
