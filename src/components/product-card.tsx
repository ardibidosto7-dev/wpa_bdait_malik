import Link from "next/link";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { ProductThumb } from "@/components/product-thumb";
import { formatIDR } from "@/lib/money";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const lowStock = product.trackStock && product.stock > 0 && product.stock <= product.minStock;
  const soldOut = product.trackStock && product.stock <= 0;

  return (
    <article className="card flex flex-col overflow-hidden">
      <Link href={`/menu/${product.slug}`} className="block p-1.5 pb-0">
        <ProductThumb product={product} className="aspect-[4/3] w-full" sizes="(max-width: 480px) 45vw, 220px" />
      </Link>

      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2">
        <Link href={`/menu/${product.slug}`} className="line-clamp-2 text-[13px] font-semibold leading-snug">
          {product.name}
        </Link>
        <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted">
          {product.section === "cafe" ? "Dibuat saat dipesan" : "Siap ambil"}
          {lowStock ? <span className="text-clay"> · stok {product.stock}</span> : null}
          {soldOut ? <span className="text-clay"> · habis</span> : null}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="text-[13px] font-bold text-ink">{formatIDR(product.price)}</span>
          <AddToCartButton product={product} />
        </div>
      </div>
    </article>
  );
}
