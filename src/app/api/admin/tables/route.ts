import { handleError, ok, readJson } from "@/lib/api";
import { listAdminTables, saveTable } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listAdminTables());
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<Parameters<typeof saveTable>[0]>(request);
    await saveTable(body, user.username);
    return ok(await listAdminTables(), { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
