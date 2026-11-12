import { handleError, ok } from "@/lib/api";
import { getProducts } from "@/lib/catalog";
import type { Section } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SORTS = new Set(["popular", "price-asc", "price-desc", "name"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sectionParam = searchParams.get("section");
    const section =
      sectionParam === "cafe" || sectionParam === "kelontong" ? (sectionParam as Section) : undefined;
    const sortParam = searchParams.get("sort") ?? "popular";

    const products = await getProducts({
      section,
      category: searchParams.get("category") ?? undefined,
      q: searchParams.get("q") ?? undefined,
      sort: (SORTS.has(sortParam) ? sortParam : "popular") as
        | "popular"
        | "price-asc"
        | "price-desc"
        | "name",
      limit: Number(searchParams.get("limit") ?? 100),
    });

    return ok(products, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" },
    });
  } catch (error) {
    return handleError(error);
  }
}
