"use client";

import Link from "next/link";
import { ProductThumb } from "@/components/product-thumb";
import { cartSubtotal, useCartStore } from "@/lib/cart-store";
import { formatIDR } from "@/lib/money";

export function CartClient() {
  const hydrated = useCartStore((state) => state.hydrated);
  const lines = useCartStore((state) => state.lines);
  const setQty = useCartStore((state) => state.setQty);
  const removeLine = useCartStore((state) => state.removeLine);
  const clear = useCartStore((state) => state.clear);

  if (!hydrated) {
    return (
      <div className="mt-4 space-y-3">
        {[0, 1].map((index) => (
          <div key={index} className="card flex gap-3 p-3">
            <div className="skeleton size-16 rounded-xl" />
            <div className="flex-1 space-y-2 py-1">
              <div className="skeleton h-3 w-2/3 rounded" />
              <div className="skeleton h-3 w-1/3 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mt-10 flex flex-col items-center text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-paper text-2xl" aria-hidden="true">
          🛒
        </span>
        <h2 className="mt-4 text-[17px] font-bold">Keranjang masih kosong</h2>
        <p className="mt-1 max-w-[16rem] text-[12.5px] leading-relaxed text-muted">
          Mulai dari menu cafe atau ambil snack dari rak toko. Keduanya bisa digabung dalam satu pesanan.
        </p>
        <Link href="/menu" className="btn btn-primary mt-5 px-6">
          Lihat menu
        </Link>
      </div>
    );
  }

  const subtotal = cartSubtotal(lines);

  return (
    <div>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-[11.5px] text-muted">{lines.length} jenis item</p>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Kosongkan semua item di keranjang?")) clear();
          }}
          className="text-[11.5px] font-semibold text-clay"
        >
          Kosongkan
        </button>
      </div>

      <ul className="mt-3 space-y-3">
        {lines.map((line) => (
          <li key={line.key} className="card p-3">
            <div className="flex gap-3">
              <ProductThumb product={line} className="size-16 shrink-0" sizes="64px" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug">{line.name}</p>
                    {line.options.length > 0 ? (
                      <p className="mt-0.5 text-[10.5px] leading-snug text-muted">
                        {line.options.map((option) => option.label).join(" · ")}
                      </p>
                    ) : null}
                    {line.note ? (
                      <p className="mt-1 text-[10.5px] italic leading-snug text-muted">“{line.note}”</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    className="shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] text-muted hover:bg-paper"
                    aria-label={`Hapus ${line.name}`}
                  >
                    Hapus
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setQty(line.key, line.qty - 1)}
                      className="grid size-8 place-items-center rounded-lg bg-paper text-base font-semibold"
                      aria-label="Kurangi jumlah"
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-[13px] font-bold" aria-live="polite">
                      {line.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty(line.key, line.qty + 1)}
                      disabled={line.stock !== null && line.qty >= line.stock}
                      className="grid size-8 place-items-center rounded-lg bg-paper text-base font-semibold disabled:opacity-40"
                      aria-label="Tambah jumlah"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-[13px] font-bold">{formatIDR(line.unitPrice * line.qty)}</span>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="card mt-4 p-3.5">
        <div className="flex items-center justify-between text-[12.5px]">
          <span className="text-muted">Subtotal</span>
          <span className="font-bold">{formatIDR(subtotal)}</span>
        </div>
        <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
          Pajak dan biaya lain dihitung di halaman checkout sesuai pengaturan toko.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-[4.6rem] z-20 border-t border-line-soft bg-cream/95 px-3 pb-2 pt-2 backdrop-blur md:inset-x-auto md:bottom-4 md:right-6 md:w-[26rem] md:rounded-2xl md:border md:shadow-float">
        <div className="app-shell flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted">Subtotal</p>
            <p className="text-[16px] font-bold">{formatIDR(subtotal)}</p>
          </div>
          <Link href="/checkout" className="btn btn-primary flex-1">
            Lanjut ke checkout
          </Link>
        </div>
      </div>

      <div className="h-20" />
    </div>
  );
}
