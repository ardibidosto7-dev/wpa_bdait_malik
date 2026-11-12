import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { archiveTable, saveTable } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const tableId = Number(id);
    if (!Number.isInteger(tableId)) throw new HttpError("ID meja tidak valid.", 400);
    const body = await readJson<Parameters<typeof saveTable>[0]>(request);
    await saveTable({ ...body, id: tableId }, user.username);
    return ok({ id: tableId });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const tableId = Number(id);
    if (!Number.isInteger(tableId)) throw new HttpError("ID meja tidak valid.", 400);
    await archiveTable(tableId, user.username);
    return ok({ id: tableId, active: false });
  } catch (error) {
    return handleError(error);
  }
}
