import { HttpError, handleError, ok, readJson } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { getOpenShift } from "@/lib/shifts";
import {
  confirmPayment,
  createOrder,
  getOrderByCode,
  updateOrderStatus,
} from "@/lib/orders";
import type { CheckoutInput } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PosBody = CheckoutInput & {
  manualDiscount?: number;
  cashReceived?: number;
};

export async function POST(request: Request) {
  try {
    const user = await requireStaff();
    const shift = await getOpenShift(user.id);
    if (!shift) {
      throw new HttpError("Buka shift kasir dulu sebelum transaksi POS.", 409);
    }

    const body = await readJson<PosBody>(request);
    const created = await createOrder(
      {
        ...body,
        customerName: (body.customerName ?? "").trim() || "Pelanggan kasir",
        type: body.type ?? "takeaway",
        paymentMethod: body.paymentMethod ?? "cash",
      },
      {
        source: "pos",
        idempotencyKey: `pos-${shift.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        manualDiscount: body.manualDiscount,
      },
    );

    await confirmPayment(created.code, user.username, {
      cashReceived: body.cashReceived,
      shiftId: shift.id,
    });
    await updateOrderStatus(created.code, "selesai", user.username);

    const order = await getOrderByCode(created.code);
    return ok(order, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
