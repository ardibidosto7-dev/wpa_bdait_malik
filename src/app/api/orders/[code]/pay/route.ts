import { handleError, ok } from "@/lib/api";
import { claimPayment } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const order = await claimPayment(code);
    return ok(order);
  } catch (error) {
    return handleError(error);
  }
}
