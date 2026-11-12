import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { deletePromo, savePromo } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const promoId = Number(id);
    if (!Number.isInteger(promoId)) throw new HttpError("ID promo tidak valid.", 400);
    const body = await readJson<Parameters<typeof savePromo>[0]>(request);
    await savePromo({ ...body, id: promoId }, user.username);
    return ok({ id: promoId });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const promoId = Number(id);
    if (!Number.isInteger(promoId)) throw new HttpError("ID promo tidak valid.", 400);
    await deletePromo(promoId, user.username);
    return ok({ id: promoId, deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
