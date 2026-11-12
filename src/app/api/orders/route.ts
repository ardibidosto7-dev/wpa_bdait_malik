import { HttpError, clientIp, fail, handleError, ok, rateLimit, readJson } from "@/lib/api";
import { createOrder, listOrders } from "@/lib/orders";
import { getSessionUser, hasRole } from "@/lib/auth";
import type { CheckoutInput } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    if (!rateLimit(`order:${ip}`, 8, 10 * 60 * 1000)) {
      return fail("Terlalu banyak pesanan dari perangkat ini. Coba lagi beberapa menit.", 429);
    }

    const body = await readJson<CheckoutInput>(request);
    const idempotencyKey = request.headers.get("idempotency-key")?.slice(0, 64) || undefined;

    const created = await createOrder(body, {
      source: "online",
      idempotencyKey,
      deviceId: request.headers.get("x-device-id")?.slice(0, 64) ?? undefined,
    });

    return ok(created, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!hasRole(user, ["kasir", "admin"])) {
      throw new HttpError("Butuh akses kasir atau admin.", 401);
    }
    const { searchParams } = new URL(request.url);
    const orders = await listOrders(Number(searchParams.get("limit") ?? 30));
    return ok(orders);
  } catch (error) {
    return handleError(error);
  }
}
