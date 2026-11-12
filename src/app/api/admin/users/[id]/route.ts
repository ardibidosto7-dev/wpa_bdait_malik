import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { deactivateUser, saveUser } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

type Body = {
  name?: string;
  role?: Role;
  phone?: string;
  pin?: string;
  active?: boolean;
};

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const userId = Number(id);
    if (!Number.isInteger(userId)) throw new HttpError("ID pengguna tidak valid.", 400);
    const body = await readJson<Body>(request);
    await saveUser({ ...body, id: userId }, user.username);
    return ok({ id: userId });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const userId = Number(id);
    if (!Number.isInteger(userId)) throw new HttpError("ID pengguna tidak valid.", 400);
    await deactivateUser(userId, user.username);
    return ok({ id: userId, active: false });
  } catch (error) {
    return handleError(error);
  }
}
