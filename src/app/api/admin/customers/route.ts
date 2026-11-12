import { handleError, ok } from "@/lib/api";
import { listCustomers } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    return ok(await listCustomers(Number(searchParams.get("limit") ?? 100)));
  } catch (error) {
    return handleError(error);
  }
}
