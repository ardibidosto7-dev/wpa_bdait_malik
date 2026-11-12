import { handleError, ok } from "@/lib/api";
import { getSettings, pickPublicSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getSettings();
    return ok(pickPublicSettings(settings), {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (error) {
    return handleError(error);
  }
}
