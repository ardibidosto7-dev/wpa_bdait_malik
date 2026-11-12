"use client";

import Link from "next/link";
import { useState } from "react";
import { lineKey, useCartStore } from "@/lib/cart-store";
import type { Product } from "@/lib/types";

type Props = {
  product: Product;
  block?: boolean;
};

export function AddToCartButton({ product, block = false }: Props) {
  const addLine = useCartStore((state) => state.addLine);
  const [added, setAdded] = useState(false);
  const hasOptions = product.options.length > 0;
  const soldOut = product.trackStock && product.stock <= 0;

  if (soldOut || !product.isAvailable) {
    return (
      <span
        className={`grid h-9 place-items-center rounded-xl bg-paper px-3 text-[11.5px] font-semibold text-muted ${
          block ? "w-full" : ""
        }`}
      >
        Habis
      </span>
    );
  }

  if (hasOptions) {
    return (
      <Link
        href={`/menu/${product.slug}`}
        className={`grid h-9 place-items-center rounded-xl bg-ink px-3 text-[11.5px] font-semibold text-white ${
          block ? "w-full" : ""
        }`}
      >
        Pilih opsi
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        addLine({
          key: lineKey(product.id, [], ""),
          productId: product.id,
          slug: product.slug,
          name: product.name,
          section: product.section,
          image: product.image,
          emoji: product.emoji,
          basePrice: product.price,
          unitPrice: product.price,
          qty: 1,
          stock: product.trackStock ? product.stock : null,
          options: [],
          note: "",
        });
        setAdded(true);
        window.dispatchEvent(new CustomEvent("bdm:cart-added"));
        window.setTimeout(() => setAdded(false), 1200);
      }}
      className={`h-9 rounded-xl px-3 text-[11.5px] font-semibold transition-colors ${
        block ? "w-full" : ""
      } ${added ? "bg-leaf text-white" : "bg-clay text-white hover:bg-clay-dark"}`}
      aria-live="polite"
    >
      {added ? "Ditambahkan ✓" : "+ Tambah"}
    </button>
  );
}
