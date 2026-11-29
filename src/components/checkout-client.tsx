"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cartSubtotal, useCartStore } from "@/lib/cart-store";
import { formatIDR } from "@/lib/money";
import { rememberOrder } from "@/lib/offline-db";
import type { OrderType, PaymentMethod, StoreTable } from "@/lib/types";

type Props = {
  settings: Record<string, string>;
  tables: StoreTable[];
  dbReady: boolean;
};

type ApiResponse = { ok: boolean; data?: { code: string; total: number }; error?: string };
type PromoResponse = {
  ok: boolean;
  data?: { valid: boolean; code: string; discount: number; title?: string; reason?: string };
  error?: string;
};

const PAYMENTS: { value: PaymentMethod; label: string; hint: string }[] = [
  { value: "cash", label: "Tunai di kasir", hint: "Bayar setelah pesanan dibuat" },
  { value: "transfer", label: "Transfer bank", hint: "Tunjukkan bukti ke kasir" },
];

function createIdempotencyKey() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = new Uint8Array(16);
  if (typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function CheckoutClient({ settings, tables, dbReady }: Props) {
  const router = useRouter();
  const hydrated = useCartStore((state) => state.hydrated);
  const lines = useCartStore((state) => state.lines);
  const storedTable = useCartStore((state) => state.tableCode);
  const setTableCode = useCartStore((state) => state.setTableCode);
  const clear = useCartStore((state) => state.clear);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<OrderType>("dine-in");
  const [tableCode, setLocalTable] = useState(storedTable ?? tables[0]?.code ?? "");
  const [address, setAddress] = useState("");
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number; title?: string } | null>(null);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKey = useRef<string>("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("bdm-guest-v1");
      if (saved) {
        const guest = JSON.parse(saved) as { name?: string; phone?: string };
        if (guest.name) setName(guest.name);
        if (guest.phone) setPhone(guest.phone);
      }
    } catch {
      // data tamu opsional
    }
    idempotencyKey.current = createIdempotencyKey();
  }, []);

  const subtotal = useMemo(() => cartSubtotal(lines), [lines]);
  const discount = promo ? Math.min(promo.discount, subtotal) : 0;
  const taxable = Math.max(subtotal - discount, 0);
  const taxPercent = Number(settings.tax_percent ?? 0);
  const servicePercent = Number(settings.service_percent ?? 0);
  const tax = Math.round((taxable * taxPercent) / 100);
  const service = Math.round((taxable * servicePercent) / 100);
  const deliveryFee = type === "delivery" ? Number(settings.delivery_fee ?? 0) : 0;
  const total = taxable + tax + service + deliveryFee;

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromo(null);
      setPromoMessage(null);
      return;
    }
    setPromoBusy(true);
    setPromoMessage(null);
    try {
      const response = await fetch("/api/promos/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const payload = (await response.json()) as PromoResponse;
      if (!response.ok || !payload.ok || !payload.data) {
        setPromo(null);
        setPromoMessage(payload.error ?? "Promo tidak bisa dipakai.");
        return;
      }
      if (payload.data.valid) {
        setPromo({ code: payload.data.code, discount: payload.data.discount, title: payload.data.title });
        setPromoMessage(`Promo ${payload.data.code} dipakai.`);
      } else {
        setPromo(null);
        setPromoMessage(payload.data.reason ?? "Promo tidak berlaku.");
      }
    } catch {
      setPromo(null);
      setPromoMessage("Tidak dapat memeriksa promo. Coba lagi saat online.");
    } finally {
      setPromoBusy(false);
    }
  }

  function clearPromo() {
    setPromo(null);
    setPromoInput("");
    setPromoMessage(null);
  }

  function isGoogleMapsUrl(value: string) {
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      return (
        host === "google.com" ||
        host.endsWith(".google.com") ||
        host === "goo.gl" ||
        host === "maps.app.goo.gl"
      );
    } catch {
      return false;
    }
  }

  function useCurrentLocation() {
    setLocationMessage(null);
    if (!navigator.geolocation) {
      setLocationMessage("Browser tidak mendukung lokasi saat ini.");
      return;
    }

    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setAddress(`https://www.google.com/maps?q=${latitude},${longitude}`);
        setLocationMessage("Lokasi Google Maps berhasil dipilih.");
        setLocationBusy(false);
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Aktifkan lokasi atau tempel tautan Google Maps."
            : "Lokasi tidak dapat ditemukan. Coba lagi atau tempel tautan Google Maps.";
        setLocationMessage(message);
        setLocationBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  }

  if (!hydrated) {
    return <div className="skeleton mt-6 h-40 rounded-2xl" />;
  }

  if (lines.length === 0) {
    return (
      <div className="mt-10 flex flex-col items-center text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-paper text-2xl" aria-hidden="true">
          🧺
        </span>
        <h2 className="mt-4 text-[17px] font-bold">Belum ada pesanan</h2>
        <p className="mt-1 max-w-[16rem] text-[12.5px] leading-relaxed text-muted">
          Tambahkan menu cafe atau produk toko dulu, lalu kembali ke halaman ini.
        </p>
        <Link href="/menu" className="btn btn-primary mt-5 px-6">
          Buka menu
        </Link>
      </div>
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) return setError("Isi nama pemesan minimal 2 karakter.");
    if (phone && !/^[0-9+\-\s]{8,24}$/.test(phone.trim())) return setError("Nomor HP belum valid.");
    if (type === "delivery" && !isGoogleMapsUrl(address.trim())) {
      return setError("Pilih lokasi saat ini atau tempel tautan Google Maps yang valid.");
    }
    if (type === "dine-in" && !tableCode) return setError("Pilih nomor meja dulu.");

    if (!idempotencyKey.current) idempotencyKey.current = createIdempotencyKey();
    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey.current,
        },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: phone.trim() || undefined,
          type,
          tableCode: type === "dine-in" ? tableCode : undefined,
          address: type === "delivery" ? address.trim() : undefined,
          note: note.trim() || undefined,
          paymentMethod: payment,
          promoCode: promo?.code,
          items: lines.map((line) => ({
            productId: line.productId,
            qty: line.qty,
            optionValueIds: line.options.map((option) => option.valueId),
            note: line.note || undefined,
          })),
        }),
      });

      const payload = (await response.json()) as ApiResponse;
      if (!response.ok || !payload.ok || !payload.data) {
        setError(payload.error ?? "Pesanan gagal dikirim. Coba lagi.");
        return;
      }

      const created = payload.data;
      window.localStorage.setItem("bdm-guest-v1", JSON.stringify({ name: name.trim(), phone: phone.trim() }));
      try {
        const raw = window.localStorage.getItem("bdm-order-codes");
        const codes: string[] = raw ? JSON.parse(raw) : [];
        window.localStorage.setItem(
          "bdm-order-codes",
          JSON.stringify([created.code, ...codes.filter((code) => code !== created.code)].slice(0, 20)),
        );
      } catch {
        // riwayat lokal opsional
      }
      await rememberOrder({
        code: created.code,
        total: created.total,
        createdAt: Date.now(),
        status: "menunggu_pembayaran",
      });

      if (type === "dine-in" && tableCode) setTableCode(tableCode);
      clear();
      router.push(`/pesanan/${created.code}`);
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4 pb-4 md:grid-cols-2">
      {!dbReady ? (
        <p className="rounded-xl border border-sand bg-peach px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-soft md:col-span-2">
          <strong>Mode demo:</strong> database belum tersambung. Isi <code>DB_HOST</code> dan kredensial
          MySQL, atau <code>DATABASE_URL</code>, lalu jalankan migrasi agar pesanan bisa dikirim.
        </p>
      ) : null}

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Data pemesan</h2>
        <div className="mt-2.5 space-y-2.5">
          <div>
            <label htmlFor="nama" className="label">
              Nama <span className="text-clay">*</span>
            </label>
            <input
              id="nama"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              placeholder="Nama untuk dipanggil"
              className="field"
              required
              maxLength={80}
            />
          </div>
          <div>
            <label htmlFor="hp" className="label">
              Nomor HP <span className="font-normal text-muted">(opsional, untuk struk)</span>
            </label>
            <input
              id="hp"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="08xxxxxxxxxx"
              className="field"
              maxLength={24}
            />
          </div>
        </div>
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Cara menikmati</h2>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {(
            [
              { value: "dine-in", label: "Di tempat", icon: "🪑" },
              { value: "takeaway", label: "Bawa pulang", icon: "🛍️" },
              { value: "delivery", label: "Diantar", icon: "🛵" },
            ] as { value: OrderType; label: string; icon: string }[]
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setType(option.value)}
              aria-pressed={type === option.value}
              className={`rounded-xl border px-2 py-2.5 text-center transition-colors ${
                type === option.value
                  ? "border-clay bg-clay-soft text-clay"
                  : "border-line bg-white text-ink-soft"
              }`}
            >
              <span className="block text-base" aria-hidden="true">
                {option.icon}
              </span>
              <span className="mt-0.5 block text-[11px] font-semibold">{option.label}</span>
            </button>
          ))}
        </div>

        {type === "dine-in" ? (
          <div className="mt-3">
            <label htmlFor="meja" className="label">
              Nomor meja <span className="text-clay">*</span>
            </label>
            <select
              id="meja"
              value={tableCode}
              onChange={(event) => setLocalTable(event.target.value)}
              className="field"
              required
            >
              <option value="">Pilih meja</option>
              {tables.map((table) => (
                <option key={table.code} value={table.code}>
                  {table.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {type === "delivery" ? (
          <div className="mt-3">
            <label htmlFor="alamat-maps" className="label">
              Lokasi tujuan pengantaran <span className="text-clay">*</span>
            </label>
            <button
              type="button"
              onClick={useCurrentLocation}
              disabled={locationBusy}
              className="btn btn-secondary w-full"
            >
              {locationBusy ? "Mencari lokasi…" : "📍 Gunakan lokasi saat ini"}
            </button>

            <div className="mt-2">
              <label htmlFor="alamat-maps" className="text-[10.5px] font-semibold text-ink-soft">
                Atau tempel tautan Google Maps
              </label>
              <input
                id="alamat-maps"
                type="url"
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
                  setLocationMessage(null);
                }}
                className="field mt-1"
                placeholder="https://maps.google.com/..."
                required
                maxLength={255}
              />
            </div>
            {locationMessage ? (
              <p
                className={`mt-1.5 text-[10.5px] ${
                  address && isGoogleMapsUrl(address) ? "text-leaf" : "text-clay"
                }`}
              >
                {locationMessage}
              </p>
            ) : null}
            {address && isGoogleMapsUrl(address) ? (
              <a
                href={address}
                target="_blank"
                rel="noreferrer"
                className="mt-2 block text-[10.5px] font-semibold text-clay underline"
              >
                Buka lokasi di Google Maps
              </a>
            ) : null}
            <p className="mt-1 text-[10.5px] text-muted">
              Ongkir {formatIDR(Number(settings.delivery_fee ?? 0))} untuk radius{" "}
              {settings.delivery_max_km ?? 5} km.
            </p>
          </div>
        ) : null}

        <div className="mt-3">
          <label htmlFor="catatan-pesanan" className="label">
            Catatan pesanan
          </label>
          <textarea
            id="catatan-pesanan"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 255))}
            rows={2}
            className="field resize-none"
            placeholder="Contoh: alat makan 2 set, pesan dibuat berurutan"
          />
        </div>
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Pembayaran</h2>
        <div className="mt-2.5 space-y-2">
          {PAYMENTS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                payment === option.value ? "border-clay bg-clay-soft/60" : "border-line bg-white"
              }`}
            >
              <input
                type="radio"
                name="payment"
                value={option.value}
                checked={payment === option.value}
                onChange={() => setPayment(option.value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`grid size-4 place-items-center rounded-full border ${
                  payment === option.value ? "border-clay" : "border-line"
                }`}
              >
                <span className={`size-2 rounded-full ${payment === option.value ? "bg-clay" : ""}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold">{option.label}</span>
                <span className="block text-[10.5px] text-muted">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
          {settings[`${payment}_note`] ?? settings.cash_note}
        </p>
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Punya kode promo?</h2>
        <div className="mt-2.5 flex gap-2">
          <input
            value={promoInput}
            onChange={(event) => setPromoInput(event.target.value.toUpperCase())}
            placeholder="Contoh: HEMAT5"
            className="field flex-1 uppercase"
            maxLength={32}
            aria-label="Kode promo"
          />
          <button
            type="button"
            onClick={() => void applyPromo()}
            disabled={promoBusy}
            className="btn btn-secondary px-4"
          >
            {promoBusy ? "Cek…" : "Pakai"}
          </button>
        </div>
        {promo ? (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-leaf-soft px-3 py-2 text-[11px] text-leaf">
            <span>
              {promo.code} · hemat {formatIDR(discount)}
            </span>
            <button type="button" onClick={clearPromo} className="font-semibold underline">
              Hapus
            </button>
          </div>
        ) : null}
        {promoMessage ? (
          <p className={`mt-2 text-[11px] ${promo ? "text-leaf" : "text-clay"}`}>{promoMessage}</p>
        ) : null}
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Ringkasan</h2>
        <ul className="mt-2 space-y-1.5">
          {lines.map((line) => (
            <li key={line.key} className="flex items-start justify-between gap-3 text-[11.5px]">
              <span className="min-w-0 text-ink-soft">
                {line.qty}× {line.name}
                {line.options.length > 0 ? (
                  <span className="block text-[10px] text-muted">
                    {line.options.map((option) => option.label).join(" · ")}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 font-semibold">{formatIDR(line.unitPrice * line.qty)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-3 space-y-1.5 border-t border-line-soft pt-2.5 text-[11.5px]">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="font-semibold">{formatIDR(subtotal)}</dd>
          </div>
          {discount > 0 ? (
            <div className="flex justify-between text-leaf">
              <dt>Diskon promo</dt>
              <dd className="font-semibold">−{formatIDR(discount)}</dd>
            </div>
          ) : null}
          {tax > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Pajak ({taxPercent}%)</dt>
              <dd className="font-semibold">{formatIDR(tax)}</dd>
            </div>
          ) : null}
          {service > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Biaya layanan ({servicePercent}%)</dt>
              <dd className="font-semibold">{formatIDR(service)}</dd>
            </div>
          ) : null}
          {deliveryFee > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Ongkir</dt>
              <dd className="font-semibold">{formatIDR(deliveryFee)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line-soft pt-2 text-[13px]">
            <dt className="font-bold">Total</dt>
            <dd className="font-bold">{formatIDR(total)}</dd>
          </div>
        </dl>
      </section>

      {error ? (
        <p role="alert" className="rounded-xl border border-clay/30 bg-clay-soft px-3 py-2.5 text-[11.5px] text-clay md:col-span-2">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={submitting} className="btn btn-primary w-full md:col-span-2">
        {submitting ? "Mengirim pesanan…" : `Kirim pesanan · ${formatIDR(total)}`}
      </button>
      <p className="text-center text-[10px] leading-relaxed text-muted md:col-span-2">
        Pesanan tunai kedaluwarsa dalam {settings.order_expiry_minutes ?? 30} menit bila belum
        dikonfirmasi kasir.
      </p>
    </form>
  );
}
