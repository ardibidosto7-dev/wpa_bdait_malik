import { handleError, ok, readJson } from "@/lib/api";
import { adjustStock, listStockMovements } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    return ok(await listStockMovements(Number(searchParams.get("limit") ?? 60)));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<{
      productId?: number;
      mode?: "in" | "opname";
      qty?: number;
      count?: number;
      note?: string;
    }>(request);
    const result = await adjustStock(body, user.username);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
