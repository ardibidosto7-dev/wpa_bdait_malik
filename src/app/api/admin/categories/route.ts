import { handleError, ok, readJson } from "@/lib/api";
import { listAdminCategories, saveCategory } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";
import type { Section } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listAdminCategories());
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<{ name?: string; section?: Section; sortOrder?: number }>(request);
    await saveCategory(body, user.username);
    return ok(await listAdminCategories(), { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
