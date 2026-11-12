import { handleError, ok, readJson } from "@/lib/api";
import { listAdminProducts, saveProduct, type ProductInput } from "@/lib/admin";
import { requireAdmin } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await listAdminProducts());
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = await readJson<ProductInput>(request);
    const product = await saveProduct(body, user.username);
    return ok(product, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
