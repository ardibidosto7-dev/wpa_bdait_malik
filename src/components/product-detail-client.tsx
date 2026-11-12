"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cartCount, lineKey, useCartStore } from "@/lib/cart-store";
import { formatIDR } from "@/lib/money";
import type { Product, SelectedOption } from "@/lib/types";

type Choice = { optionId: number; valueId: number };

export function ProductDetailClient({ product }: { product: Product }) {
  const addLine = useCartStore((state) => state.addLine);
  const lines = useCartStore((state) => state.lines);
  const collapsedCount = Math.min(product.trackStock ? product.stock : 99, 99);

  const defaults = useMemo<Choice[]>(() => {
    const result: Choice[] = [];
    for (const option of product.options) {
      const preset = option.values.find((value) => value.isDefault) ?? option.values[0];
      if (option.required && preset) result.push({ optionId: option.id, valueId: preset.id });
    }
    return result;
  }, [product.options]);

  const [choices, setChoices] = useState<Choice[]>(defaults);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [added, setAdded] = useState(false);

  const selectedValues = useMemo(() => {
    const map = new Map<number, number[]>();
    for (const choice of choices) {
      const list = map.get(choice.optionId) ?? [];
      list.push(choice.valueId);
      map.set(choice.optionId, list);
    }
    return map;
  }, [choices]);

  const selectedOptions = useMemo<SelectedOption[]>(() => {
    const result: SelectedOption[] = [];
    for (const option of product.options) {
      const valueIds = selectedValues.get(option.id) ?? [];
      for (const valueId of valueIds) {
        const value = option.values.find((item) => item.id === valueId);
        if (!value) continue;
        result.push({
          optionId: option.id,
          optionName: option.name,
          valueId: value.id,
          label: value.label,
          priceDelta: value.priceDelta,
        });
      }
    }
    return result;
  }, [product.options, selectedValues]);

  const unitPrice = product.price + selectedOptions.reduce((sum, option) => sum + option.priceDelta, 0);
  const missingRequired = product.options.filter(
    (option) => option.required && option.type === "variant" && !(selectedValues.get(option.id)?.length ?? 0),
  );
  const soldOut = product.trackStock && product.stock <= 0;

  function toggle(optionId: number, valueId: number, type: "variant" | "addon", maxSelect: number) {
    setChoices((current) => {
      const existing = current.filter((choice) => choice.optionId === optionId && choice.valueId === valueId);
      if (type === "variant") {
        return [...current.filter((choice) => choice.optionId !== optionId), { optionId, valueId }];
      }
      if (existing.length > 0) {
        return current.filter((choice) => !(choice.optionId === optionId && choice.valueId === valueId));
      }
      const forOption = current.filter((choice) => choice.optionId === optionId);
      if (forOption.length >= maxSelect) return current;
      return [...current, { optionId, valueId }];
    });
    setAdded(false);
  }

  function addToCart() {
    if (soldOut || missingRequired.length > 0) return;
    const valueIds = selectedOptions.map((option) => option.valueId);
    addLine({
      key: lineKey(product.id, valueIds, note),
      productId: product.id,
      slug: product.slug,
      name: product.name,
      section: product.section,
      image: product.image,
      emoji: product.emoji,
      basePrice: product.price,
      unitPrice,
      qty,
      stock: product.trackStock ? product.stock : null,
      options: selectedOptions,
      note: note.trim(),
    });
    setAdded(true);
    window.dispatchEvent(new CustomEvent("bdm:cart-added"));
  }

  return (
    <>
      <div className="mt-6 space-y-4 px-4">
        {product.options.map((option) => {
          const valueIds = selectedValues.get(option.id) ?? [];
          return (
            <fieldset key={option.id} className="card p-3.5">
              <legend className="flex w-full items-baseline justify-between gap-2 px-0.5">
                <span className="text-[13px] font-bold">{option.name}</span>
                <span className="text-[10.5px] font-medium text-muted">
                  {option.type === "variant" ? (option.required ? "Wajib" : "Opsional") : `Maks ${option.maxSelect}`}
                </span>
              </legend>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const active = valueIds.includes(value.id);
                  return (
                    <button
                      key={value.id}
                      type="button"
                      onClick={() => toggle(option.id, value.id, option.type, option.maxSelect)}
                      aria-pressed={active}
                      className={`flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium transition-colors ${
                        active
                          ? "border-clay bg-clay-soft text-clay"
                          : "border-line bg-white text-ink-soft hover:bg-paper"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`grid size-4 place-items-center border text-[9px] ${
                          option.type === "variant" ? "rounded-full" : "rounded-[4px]"
                        } ${active ? "border-clay bg-clay text-white" : "border-line text-transparent"}`}
                      >
                        ✓
                      </span>
                      {value.label}
                      {value.priceDelta !== 0 ? (
                        <span className="text-[10.5px] text-muted">+{formatIDR(value.priceDelta)}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <div className="card p-3.5">
          <label htmlFor="catatan" className="text-[13px] font-bold">
            Catatan untuk dapur
          </label>
          <p className="mt-0.5 text-[10.5px] text-muted">Contoh: es sedikit, tanpa gula, bungkus terpisah.</p>
          <textarea
            id="catatan"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 160))}
            rows={2}
            className="field mt-2 resize-none"
            placeholder="Opsional"
          />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-line bg-white px-3.5 py-2.5">
          <span className="text-[13px] font-semibold">Jumlah</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQty((value) => Math.max(1, value - 1))}
              className="grid size-9 place-items-center rounded-lg bg-paper text-lg font-semibold"
              aria-label="Kurangi jumlah"
            >
              −
            </button>
            <span className="w-8 text-center text-[14px] font-bold" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((value) => Math.min(value + 1, collapsedCount))}
              className="grid size-9 place-items-center rounded-lg bg-paper text-lg font-semibold"
              aria-label="Tambah jumlah"
              disabled={qty >= collapsedCount}
            >
              +
            </button>
          </div>
        </div>

        {missingRequired.length > 0 ? (
          <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">
            Pilih {missingRequired.map((option) => option.name).join(", ")} dulu.
          </p>
        ) : null}
      </div>

      {added ? (
        <div className="fixed inset-x-0 bottom-[7.6rem] z-40 px-3 md:inset-x-auto md:bottom-24 md:right-6 md:w-[26rem]">
          <div className="app-shell animate-rise">
            <div className="card flex items-center gap-3 border-sage p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf">✓</span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold">Masuk keranjang</p>
                <p className="text-[11px] text-muted">
                  {cartCountLabel(cartCount(lines))} · {formatIDR(unitPrice * qty)}
                </p>
              </div>
              <Link href="/keranjang" className="btn btn-primary h-9 min-h-0 px-3 text-[11.5px]">
                Lihat
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-[4.6rem] z-20 border-t border-line-soft bg-cream/95 px-3 pb-2 pt-2 backdrop-blur md:inset-x-auto md:bottom-4 md:right-6 md:w-[26rem] md:rounded-2xl md:border md:shadow-float">
        <div className="app-shell flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted">Total</p>
            <p className="text-[16px] font-bold">{formatIDR(unitPrice * qty)}</p>
          </div>
          <button
            type="button"
            onClick={addToCart}
            disabled={soldOut || missingRequired.length > 0}
            className="btn btn-primary flex-1"
          >
            {soldOut ? "Stok habis" : "Tambah ke keranjang"}
          </button>
        </div>
      </div>

      <div className="h-20" />
    </>
  );
}

function cartCountLabel(count: number): string {
  return `${count} item di keranjang`;
}
