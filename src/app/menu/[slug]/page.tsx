import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/product-detail-client";
import { ProductThumb } from "@/components/product-thumb";
import { getProductBySlug, getProducts } from "@/lib/catalog";
import { formatIDR } from "@/lib/money";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Produk tidak ditemukan" };
  return {
    title: product.name,
    description: product.description.slice(0, 150),
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, related] = await Promise.all([
    getProductBySlug(slug),
    getProducts({ limit: 4 }),
  ]);

  if (!product) notFound();

  const suggestions = related.filter(
    (item) => item.slug !== product.slug && item.section === product.section,
  );

  return (
    <div className="pb-4">
      <div className="px-4 pt-3">
        <Link href="/menu" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-muted">
          <span aria-hidden="true">←</span> Kembali ke menu
        </Link>
      </div>

      <div className="mt-3 px-4">
        <ProductThumb
          product={product}
          className="aspect-[4/3] w-full"
          sizes="(max-width: 480px) 100vw, 420px"
        />
      </div>

      <div className="px-4 pt-4">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-clay">
          {product.categoryName} · {product.section === "cafe" ? "dibuat saat dipesan" : "siap ambil"}
        </p>
        <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-tight">{product.name}</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{product.description}</p>

        <div className="mt-3 flex items-center gap-3 text-[12px]">
          <span className="text-[18px] font-bold">{formatIDR(product.price)}</span>
          {product.trackStock ? (
            product.stock <= 0 ? (
              <span className="rounded-full bg-clay-soft px-2 py-0.5 font-semibold text-clay">Habis</span>
            ) : (
              <span className="rounded-full bg-leaf-soft px-2 py-0.5 font-semibold text-leaf">
                stok {product.stock}
              </span>
            )
          ) : (
            <span className="rounded-full bg-leaf-soft px-2 py-0.5 font-semibold text-leaf">Tersedia</span>
          )}
        </div>
      </div>

      <ProductDetailClient product={product} />

      {suggestions.length > 0 ? (
        <section className="mt-8 px-4">
          <h2 className="section-title">Sering dipesan juga</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {suggestions.slice(0, 2).map((item) => (
              <Link key={item.id} href={`/menu/${item.slug}`} className="card flex gap-2.5 p-2">
                <ProductThumb product={item} className="size-14 shrink-0" sizes="56px" />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[11.5px] font-semibold leading-snug">{item.name}</p>
                  <p className="mt-1 text-[11px] font-bold">{formatIDR(item.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
