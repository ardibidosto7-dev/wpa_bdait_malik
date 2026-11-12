import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { requestRefund } from "@/lib/admin";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireStaff();
    const { code } = await params;
    const body = await readJson<{ reason?: string }>(request);
    const result = await requestRefund(code, body.reason ?? "", user.username);
    return ok(result, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
