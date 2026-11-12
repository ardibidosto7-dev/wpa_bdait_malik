import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { archiveProduct, saveProduct, type ProductInput } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) throw new HttpError("ID produk tidak valid.", 400);
    const body = await readJson<ProductInput>(request);
    return ok(await saveProduct(body, user.username, productId));
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) throw new HttpError("ID produk tidak valid.", 400);
    await archiveProduct(productId, user.username);
    return ok({ id: productId, archived: true });
  } catch (error) {
    return handleError(error);
  }
}
