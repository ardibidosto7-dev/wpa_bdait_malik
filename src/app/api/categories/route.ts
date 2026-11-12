import { fail, handleError, ok } from "@/lib/api";
import { getCategories } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await getCategories();
    return ok(categories, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (error) {
    return handleError(error);
  }
}

export function POST() {
  return fail("Metode tidak diizinkan.", 405);
}
