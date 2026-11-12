"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  Order,
  Product,
  SelectedOption,
  StoreTable,
  Shift,
  OrderType,
  PaymentMethod,
} from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatIDR } from "@/lib/money";

type Props = {
  products: Product[];
  tables: StoreTable[];
  shift: Shift | null;
  taxPercent: number;
  servicePercent: number;
  dbReady: boolean;
};

type PosLine = {
  key: string;
  product: Product;
  qty: number;
  options: SelectedOption[];
  unitPrice: number;
  note: string;
};

type Success = { order: Order; change: number | null };

function buildOptions(product: Product, selection: Record<number, number[]>): SelectedOption[] {
  return product.options.flatMap((option) =>
    option.values
      .filter((value) => (selection[option.id] ?? []).includes(value.id))
      .map((value) => ({
        optionId: option.id,
        optionName: option.name,
        valueId: value.id,
        label: value.label,
        priceDelta: value.priceDelta,
      })),
  );
}

function defaultSelection(product: Product): Record<number, number[]> {
  const selection: Record<number, number[]> = {};
  for (const option of product.options) {
    if (option.type === "variant") {
      const preferred = option.values.find((value) => value.isDefault) ?? option.values[0];
      if (preferred) selection[option.id] = [preferred.id];
    } else {
      selection[option.id] = [];
    }
  }
  return selection;
}

export function PosClient({ products, tables, shift, taxPercent, servicePercent, dbReady }: Props) {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<"semua" | "cafe" | "kelontong">("semua");
  const [lines, setLines] = useState<PosLine[]>([]);
  const [active, setActive] = useState<Product | null>(null);
  const [selection, setSelection] = useState<Record<number, number[]>>({});
  const [modalQty, setModalQty] = useState(1);
  const [modalNote, setModalNote] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [orderType, setOrderType] = useState<OrderType>("takeaway");
  const [tableCode, setTableCode] = useState(tables[0]?.code ?? "");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [manualDiscount, setManualDiscount] = useState("");
  const [cashReceived, setCashReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (section !== "semua" && product.section !== section) return false;
      if (!term) return true;
      return (
        product.name.toLowerCase().includes(term) ||
        product.categoryName.toLowerCase().includes(term) ||
        (product.sku ?? "").toLowerCase().includes(term)
      );
    });
  }, [products, query, section]);

  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const discount = Math.min(Math.max(0, Math.round(Number(manualDiscount) || 0)), subtotal);
  const taxable = Math.max(subtotal - discount, 0);
  const tax = Math.round((taxable * taxPercent) / 100);
  const service = Math.round((taxable * servicePercent) / 100);
  const total = taxable + tax + service;
  const change =
    payment === "cash" && Number(cashReceived) > 0 ? Number(cashReceived) - total : null;

  function addLine(product: Product, options: SelectedOption[], qty: number, note: string) {
    const unitPrice = product.price + options.reduce((sum, option) => sum + option.priceDelta, 0);
    const key = `${product.id}:${options
      .map((option) => option.valueId)
      .sort((a, b) => a - b)
      .join("-")}:${note}`;
    setLines((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) =>
          line.key === key ? { ...line, qty: Math.min(99, line.qty + qty) } : line,
        );
      }
      return [...current, { key, product, qty, options, unitPrice, note }];
    });
    setSuccess(null);
  }

  function tapProduct(product: Product) {
    if (!product.isAvailable) return;
    if (product.trackStock && product.stock <= 0) return;
    if (product.options.length === 0) {
      addLine(product, [], 1, "");
      return;
    }
    setActive(product);
    setSelection(defaultSelection(product));
    setModalQty(1);
    setModalNote("");
  }

  function toggleValue(optionId: number, valueId: number, type: "variant" | "addon", maxSelect: number) {
    setSelection((current) => {
      const existing = current[optionId] ?? [];
      if (type === "variant") return { ...current, [optionId]: [valueId] };
      if (existing.includes(valueId)) {
        return { ...current, [optionId]: existing.filter((id) => id !== valueId) };
      }
      if (existing.length >= maxSelect) return current;
      return { ...current, [optionId]: [...existing, valueId] };
    });
  }

  function confirmActive() {
    if (!active) return;
    for (const option of active.options) {
      if (option.type === "variant" && option.required && (selection[option.id] ?? []).length !== 1) {
        setError(`Pilih ${option.name} dulu.`);
        return;
      }
    }
    addLine(active, buildOptions(active, selection), modalQty, modalNote.trim());
    setActive(null);
    setError(null);
  }

  function setQty(key: string, qty: number) {
    setLines((current) =>
      current
        .map((line) => (line.key === key ? { ...line, qty: Math.max(0, Math.min(99, qty)) } : line))
        .filter((line) => line.qty > 0),
    );
  }

  async function submit() {
    if (!shift) {
      setError("Buka shift dulu sebelum transaksi.");
      return;
    }
    if (lines.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }
    if (orderType === "dine-in" && !tableCode) {
      setError("Pilih meja untuk pesanan di tempat.");
      return;
    }
    if (payment === "cash" && cashReceived && Number(cashReceived) < total) {
      setError("Uang diterima kurang dari total.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const order = await apiRequest<Order>("/api/pos/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: customerName.trim() || "Pelanggan kasir",
          customerPhone: customerPhone.trim() || undefined,
          type: orderType,
          tableCode: orderType === "dine-in" ? tableCode : undefined,
          paymentMethod: payment,
          manualDiscount: discount,
          cashReceived: payment === "cash" ? Number(cashReceived) || undefined : undefined,
          items: lines.map((line) => ({
            productId: line.product.id,
            qty: line.qty,
            optionValueIds: line.options.map((option) => option.valueId),
            note: line.note || undefined,
          })),
        }),
      });
      setSuccess({
        order,
        change: payment === "cash" && Number(cashReceived) > 0 ? Number(cashReceived) - order.total : null,
      });
      setLines([]);
      setManualDiscount("");
      setCashReceived("");
      setCustomerName("");
      setCustomerPhone("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transaksi gagal.");
    } finally {
      setBusy(false);
    }
  }

  if (!shift) {
    return (
      <div className="card mt-4 p-5 text-center">
        <p className="text-[15px] font-bold">Shift belum dibuka</p>
        <p className="mx-auto mt-1 max-w-xs text-[11.5px] leading-relaxed text-muted">
          Transaksi POS perlu modal kas awal agar tutup shift bisa dihitung.
        </p>
        <Link href="/kasir/shift" className="btn btn-primary mt-4 w-full">
          Buka shift sekarang
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-ink px-3.5 py-2.5 text-cream">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-cream/70">
            Shift #{shift.id} · modal {formatIDR(shift.openingCash)}
          </span>
          <Link href="/kasir/shift" className="font-semibold text-sand underline">
            Tutup shift
          </Link>
        </div>
      </div>

      {success ? (
        <div className="card border-leaf/30 p-3.5">
          <p className="text-[13px] font-bold text-leaf">Transaksi tersimpan · {success.order.code}</p>
          <p className="mt-0.5 text-[11.5px] text-ink-soft">
            Total {formatIDR(success.order.total)}
            {success.change !== null ? ` · kembalian ${formatIDR(Math.max(0, success.change))}` : ""}
          </p>
          <div className="mt-2 flex gap-2">
            <Link href={`/pesanan/${success.order.code}`} target="_blank" className="btn btn-secondary min-h-9 flex-1 text-[12px]">
              Lihat struk
            </Link>
            <button type="button" onClick={() => setSuccess(null)} className="btn btn-primary min-h-9 flex-1 text-[12px]">
              Transaksi baru
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <div>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari produk / scan SKU…"
              className="field flex-1"
              aria-label="Cari produk POS"
            />
            <select
              value={section}
              onChange={(event) => setSection(event.target.value as "semua" | "cafe" | "kelontong")}
              className="field w-24"
              aria-label="Bagian"
            >
              <option value="semua">Semua</option>
              <option value="cafe">Cafe</option>
              <option value="kelontong">Toko</option>
            </select>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {filtered.map((product) => {
              const outOfStock = product.trackStock && product.stock <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => tapProduct(product)}
                  disabled={!product.isAvailable || outOfStock}
                  className="card flex min-h-[4.5rem] flex-col items-start p-2.5 text-left disabled:opacity-50"
                >
                  <span className="text-lg" aria-hidden="true">
                    {product.emoji || (product.section === "cafe" ? "☕" : "🛒")}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-[11.5px] font-semibold leading-tight">{product.name}</span>
                  <span className="mt-auto text-[11px] font-bold text-clay">{formatIDR(product.price)}</span>
                  {product.trackStock ? (
                    <span className="text-[9.5px] text-muted">stok {product.stock}</span>
                  ) : (
                    <span className="text-[9.5px] text-muted">dibuat saat dipesan</span>
                  )}
                </button>
              );
            })}
            {filtered.length === 0 ? (
              <p className="col-span-2 card px-4 py-6 text-center text-[11.5px] text-muted">
                Produk tidak ditemukan.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2.5">
          <section className="card p-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold">Keranjang kasir</h2>
              <span className="text-[10.5px] text-muted">{lines.length} jenis</span>
            </div>
            {lines.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-muted">Ketuk produk untuk menambah.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line-soft">
                {lines.map((line) => (
                  <li key={line.key} className="py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold">{line.product.name}</p>
                        {line.options.length > 0 ? (
                          <p className="text-[10px] text-muted">
                            {line.options.map((option) => option.label).join(" · ")}
                          </p>
                        ) : null}
                        {line.note ? <p className="text-[10px] italic text-muted">“{line.note}”</p> : null}
                      </div>
                      <span className="shrink-0 text-[11.5px] font-semibold">
                        {formatIDR(line.unitPrice * line.qty)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty - 1)}
                        className="grid size-7 place-items-center rounded-lg border border-line text-[13px] font-bold"
                        aria-label={`Kurangi ${line.product.name}`}
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-[11.5px] font-semibold">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty + 1)}
                        className="grid size-7 place-items-center rounded-lg border border-line text-[13px] font-bold"
                        aria-label={`Tambah ${line.product.name}`}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setQty(line.key, 0)}
                        className="ml-auto text-[10px] text-muted underline"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card space-y-2 p-3">
            <h2 className="text-[13px] font-bold">Pembayaran</h2>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "cash", label: "Tunai" },
                  { value: "transfer", label: "Transfer" },
                ] as { value: PaymentMethod; label: string }[]
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPayment(option.value)}
                  aria-pressed={payment === option.value}
                  className={`rounded-xl border px-2 py-2 text-[11.5px] font-semibold ${
                    payment === option.value ? "border-clay bg-clay-soft text-clay" : "border-line bg-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "takeaway", label: "Bawa pulang" },
                  { value: "dine-in", label: "Di tempat" },
                ] as { value: OrderType; label: string }[]
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setOrderType(option.value)}
                  aria-pressed={orderType === option.value}
                  className={`rounded-xl border px-2 py-2 text-[11.5px] font-semibold ${
                    orderType === option.value ? "border-leaf bg-leaf-soft text-leaf" : "border-line bg-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {orderType === "dine-in" ? (
              <select
                value={tableCode}
                onChange={(event) => setTableCode(event.target.value)}
                className="field"
                aria-label="Meja"
              >
                <option value="">Pilih meja</option>
                {tables.map((table) => (
                  <option key={table.code} value={table.code}>
                    {table.name}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <input
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Nama pelanggan"
                className="field"
                maxLength={80}
                aria-label="Nama pelanggan"
              />
              <input
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder="No. HP (poin)"
                className="field"
                inputMode="tel"
                maxLength={24}
                aria-label="Nomor HP pelanggan"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="label">Diskon manual (Rp)</span>
                <input
                  type="number"
                  min={0}
                  value={manualDiscount}
                  onChange={(event) => setManualDiscount(event.target.value)}
                  className="field"
                />
              </label>
              <label>
                <span className="label">Uang diterima</span>
                <input
                  type="number"
                  min={0}
                  value={cashReceived}
                  onChange={(event) => setCashReceived(event.target.value)}
                  className="field"
                  disabled={payment !== "cash"}
                />
              </label>
            </div>
          </section>

          <section className="card space-y-1 p-3">
            <div className="flex justify-between text-[11.5px]">
              <span className="text-muted">Subtotal</span>
              <span className="font-semibold">{formatIDR(subtotal)}</span>
            </div>
            {discount > 0 ? (
              <div className="flex justify-between text-[11.5px] text-leaf">
                <span>Diskon</span>
                <span>−{formatIDR(discount)}</span>
              </div>
            ) : null}
            {tax > 0 ? (
              <div className="flex justify-between text-[11.5px]">
                <span className="text-muted">Pajak</span>
                <span>{formatIDR(tax)}</span>
              </div>
            ) : null}
            {service > 0 ? (
              <div className="flex justify-between text-[11.5px]">
                <span className="text-muted">Layanan</span>
                <span>{formatIDR(service)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-line-soft pt-1.5 text-[14px] font-bold">
              <span>Total</span>
              <span>{formatIDR(total)}</span>
            </div>
            {change !== null ? (
              <div className="flex justify-between text-[11.5px] font-semibold text-leaf">
                <span>Kembalian</span>
                <span>{formatIDR(Math.max(0, change))}</span>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy || lines.length === 0 || !dbReady}
              className="btn btn-primary mt-1 w-full"
            >
              {busy ? "Menyimpan…" : `Bayar · ${formatIDR(total)}`}
            </button>
          </section>
        </div>
      </div>

      {active ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={`Atur ${active.name}`}>
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Tutup" onClick={() => setActive(null)} />
          <div className="relative z-10 max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-4 shadow-float">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[15px] font-bold">{active.name}</h2>
                <p className="text-[11px] text-muted">{formatIDR(active.price)}</p>
              </div>
              <button type="button" onClick={() => setActive(null)} className="grid size-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
                ✕
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {active.options.map((option) => (
                <div key={option.id}>
                  <p className="text-[11.5px] font-semibold">
                    {option.name}
                    <span className="ml-1 text-[10px] font-normal text-muted">
                      {option.type === "variant" ? "pilih satu" : `maks ${option.maxSelect}`}
                      {option.required ? " · wajib" : ""}
                    </span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {option.values.map((value) => {
                      const chosen = (selection[option.id] ?? []).includes(value.id);
                      return (
                        <button
                          key={value.id}
                          type="button"
                          onClick={() => toggleValue(option.id, value.id, option.type, option.maxSelect)}
                          aria-pressed={chosen}
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
                            chosen ? "border-clay bg-clay-soft text-clay" : "border-line bg-white text-ink-soft"
                          }`}
                        >
                          {value.label}
                          {value.priceDelta !== 0 ? ` +${formatIDR(value.priceDelta)}` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <label>
                <span className="label">Catatan item</span>
                <input
                  value={modalNote}
                  onChange={(event) => setModalNote(event.target.value)}
                  className="field"
                  maxLength={160}
                  placeholder="Contoh: tanpa es"
                />
              </label>

              <div className="flex items-center gap-3">
                <span className="text-[11.5px] font-semibold">Jumlah</span>
                <button
                  type="button"
                  onClick={() => setModalQty((value) => Math.max(1, value - 1))}
                  className="grid size-9 place-items-center rounded-xl border border-line text-[15px] font-bold"
                >
                  −
                </button>
                <span className="w-8 text-center text-[14px] font-bold">{modalQty}</span>
                <button
                  type="button"
                  onClick={() => setModalQty((value) => Math.min(99, value + 1))}
                  className="grid size-9 place-items-center rounded-xl border border-line text-[15px] font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <button type="button" onClick={confirmActive} className="btn btn-primary mt-4 w-full">
              Tambah ke keranjang
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
