import { CatalogClient } from "@/components/catalog-client";
import { TableBootstrap } from "@/components/table-bootstrap";
import { getCategories, getProducts, getTables } from "@/lib/catalog";
import type { Section } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Menu & produk" };

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; category?: string; pilih?: string; meja?: string }>;
}) {
  const params = await searchParams;
  const [products, categories, tables] = await Promise.all([
    getProducts({ limit: 200 }),
    getCategories(),
    getTables(),
  ]);

  const section: Section | undefined =
    params.section === "kelontong" ? "kelontong" : params.section === "cafe" ? "cafe" : undefined;

  return (
    <div className="px-4 pt-3">
      {params.meja ? <TableBootstrap code={params.meja} /> : null}
      <header>
        <h1 className="text-[22px] font-bold tracking-tight">Mau pesan apa hari ini?</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Pilih dari menu cafe yang dibuat saat dipesan, atau ambil langsung dari rak kelontong.
        </p>
      </header>

      <CatalogClient
        products={products}
        categories={categories}
        tables={tables}
        initialSection={section}
        initialCategory={params.category}
        openTablePicker={params.pilih === "meja"}
      />
    </div>
  );
}
