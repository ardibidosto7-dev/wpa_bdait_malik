import { fail, handleError, ok } from "@/lib/api";
import { getOrderByCode } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    if (!/^BDM-[A-Z0-9-]{4,20}$/i.test(code)) return fail("Kode pesanan tidak valid.", 400);

    const order = await getOrderByCode(code);
    if (!order) return fail("Pesanan tidak ditemukan.", 404);

    return ok(order, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
