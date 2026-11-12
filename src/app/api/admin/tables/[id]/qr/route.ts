import QRCode from "qrcode";
import { HttpError, handleError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { hasDatabase, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    await requireAdmin();
    const { id } = await params;
    const tableId = Number(id);
    if (!Number.isInteger(tableId)) throw new HttpError("ID meja tidak valid.", 400);

    let code: string | null = null;
    if (hasDatabase()) {
      const rows = await query<{ code: string }>("SELECT code FROM tables WHERE id = ? LIMIT 1", [
        tableId,
      ]);
      code = rows[0]?.code ?? null;
    }
    if (!code) throw new HttpError("Meja tidak ditemukan.", 404);

    const url = new URL(request.url);
    const origin = (url.searchParams.get("origin") || url.origin).replace(/\/$/, "");
    const target = `${origin}/menu?meja=${encodeURIComponent(code)}`;

    const dataUrl = await QRCode.toDataURL(target, {
      width: 512,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#30251fff", light: "#ffffffff" },
    });

    return ok({ code, url: target, dataUrl });
  } catch (error) {
    return handleError(error);
  }
}
