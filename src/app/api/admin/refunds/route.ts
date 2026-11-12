import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { listRefunds, requestRefund } from "@/lib/admin";
import { requireAdmin, requireStaff } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listRefunds(100));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireStaff();
    const body = await readJson<{ code?: string; reason?: string }>(request);
    const code = (body.code ?? "").trim();
    if (!code) throw new HttpError("Kode pesanan wajib diisi.", 400);
    const created = await requestRefund(code, body.reason ?? "", user.username);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
