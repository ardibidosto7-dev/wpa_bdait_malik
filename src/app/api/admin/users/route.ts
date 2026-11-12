import { handleError, ok, readJson } from "@/lib/api";
import { listUsers, saveUser } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listUsers());
  } catch (error) {
    return handleError(error);
  }
}

type Body = {
  name?: string;
  username?: string;
  role?: Role;
  phone?: string;
  pin?: string;
  active?: boolean;
};

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<Body>(request);
    await saveUser(body, user.username);
    return ok(await listUsers(), { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
