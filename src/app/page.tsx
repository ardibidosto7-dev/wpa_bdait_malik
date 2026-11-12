import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { ProductThumb } from "@/components/product-thumb";
import { TableBootstrap } from "@/components/table-bootstrap";
import { TablePicker } from "@/components/table-picker";
import { getProducts, getTables } from "@/lib/catalog";
import { formatIDR } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ meja?: string }>;
}) {
  const [{ meja }, products, tables, settings] = await Promise.all([
    searchParams,
    getProducts({ limit: 100 }),
    getTables(),
    getSettings(),
  ]);

  const popular = products.filter((product) => product.isPopular).slice(0, 4);
  const highlights = popular.length > 0 ? popular : products.slice(0, 4);
  const toko = products.filter((product) => product.section === "kelontong").slice(0, 4);
  const cafeCount = products.filter((product) => product.section === "cafe").length;
  const tokoCount = products.filter((product) => product.section === "kelontong").length;

  return (
    <div className="px-4 pt-3 md:px-8 md:pt-6">
      {meja ? <TableBootstrap code={meja} /> : null}

      <section className="relative overflow-hidden rounded-3xl bg-ink px-5 pb-5 pt-6 text-cream md:px-10 md:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-clay/35 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-10 size-40 rounded-full bg-sand/20 blur-2xl"
        />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-sand">
              Cafe &amp; Kelontong
            </span>
            <TablePicker tables={tables} />
          </div>

          <h1 className="mt-4 text-[27px] font-bold leading-[1.1] tracking-tight text-cream">
            Ngopi dulu,
            <br />
            yuk.
          </h1>
          <p className="mt-2 max-w-[17rem] text-[12.5px] leading-relaxed text-cream/70">
            {settings.tagline ?? "Racikan segar & kebutuhan harian, satu keranjang."}
          </p>

          <div className="mt-5 flex gap-2">
            <Link href="/menu?section=cafe" className="btn btn-primary flex-1">
              Pesan sekarang
            </Link>
            <Link
              href="/menu?section=kelontong"
              className="btn flex-1 border border-white/20 bg-white/5 text-cream"
            >
              Belanja toko
            </Link>
          </div>

          <dl className="mt-5 flex gap-5 border-t border-white/10 pt-3.5 text-[10.5px] text-cream/60">
            <div>
              <dt className="uppercase tracking-wide">Menu cafe</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-cream">{cafeCount} item</dd>
            </div>
            <div>
              <dt className="uppercase tracking-wide">Stok toko</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-cream">{tokoCount} produk</dd>
            </div>
            <div>
              <dt className="uppercase tracking-wide">Buka</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-cream">{settings.open_hours ?? "08.00 - 22.00"}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="section-title">Pilihan hari ini</h2>
          <Link href="/menu" className="text-[11.5px] font-semibold text-clay">
            Lihat semua
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          {highlights.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="section-title">Dari rak toko</h2>
          <Link href="/menu?section=kelontong" className="text-[11.5px] font-semibold text-clay">
            Semua produk
          </Link>
        </div>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {toko.map((product) => (
            <Link
              key={product.id}
              href={`/menu/${product.slug}`}
              className="card flex w-36 shrink-0 flex-col overflow-hidden"
            >
              <ProductThumb product={product} className="aspect-square w-full" sizes="144px" />
              <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
                <span className="line-clamp-2 text-[12px] font-semibold leading-snug">{product.name}</span>
                <span className="mt-auto pt-1.5 text-[11.5px] font-bold text-ink">{formatIDR(product.price)}</span>
                <span className="text-[9.5px] font-medium uppercase tracking-wide text-muted">
                  stok {product.stock}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-3xl border border-sage bg-leaf-soft p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-lg" aria-hidden="true">
            🌿
          </span>
          <div>
            <h2 className="text-[14px] font-bold text-leaf">Satu keranjang, dua dapur</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft/80">
              Minuman dibuat saat dipesan, snack kelontong langsung disiapkan dari rak. Status tiap
              item terlihat di halaman pesanan.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 text-[11.5px]">
        <Link href="/info" className="card flex flex-col gap-1 p-3.5">
          <span className="text-base" aria-hidden="true">📍</span>
          <span className="font-semibold">Lokasi &amp; jam buka</span>
          <span className="text-muted">{settings.address ?? "Jl. Malik Raya No. 12"}</span>
        </Link>
        <a
          href={`https://wa.me/${settings.whatsapp ?? "6281234567890"}`}
          target="_blank"
          rel="noreferrer"
          className="card flex flex-col gap-1 p-3.5"
        >
          <span className="text-base" aria-hidden="true">💬</span>
          <span className="font-semibold">Tanya kasir</span>
          <span className="text-muted">Balasan cepat via WhatsApp</span>
        </a>
      </section>

      <p className="mt-7 text-center text-[10.5px] leading-relaxed text-muted">
        Harga sudah termasuk pajak sesuai pengaturan toko.
        <br />
        cafe bdait malik · dibuat untuk HP murah dan sinyal seadanya.
      </p>
    </div>
  );
}
