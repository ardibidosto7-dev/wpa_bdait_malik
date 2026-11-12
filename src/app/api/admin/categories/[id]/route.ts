import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { archiveCategory, saveCategory } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";
import type { Section } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId)) throw new HttpError("ID kategori tidak valid.", 400);
    const body = await readJson<{ name?: string; section?: Section; sortOrder?: number }>(request);
    await saveCategory(body, user.username, categoryId);
    return ok({ id: categoryId });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId)) throw new HttpError("ID kategori tidak valid.", 400);
    await archiveCategory(categoryId, user.username);
    return ok({ id: categoryId, archived: true });
  } catch (error) {
    return handleError(error);
  }
}
