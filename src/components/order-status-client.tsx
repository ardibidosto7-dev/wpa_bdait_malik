"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDateTime, formatTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";
import {
  PAYMENT_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  TIMELINE,
  ORDER_TYPE_LABEL,
  isTerminal,
  timelineIndex,
} from "@/lib/order-status";
import type { Order } from "@/lib/types";
import { rememberOrder } from "@/lib/offline-db";

type Props = {
  initialOrder: Order;
  notes: { cash: string; transfer: string };
  whatsapp: string;
  bank: { account: string; holder: string };
  receiptFooter: string;
};

type ApiResponse = { ok: boolean; data?: Order; error?: string };

export function OrderStatusClient({ initialOrder, notes, whatsapp, bank, receiptFooter }: Props) {
  const [order, setOrder] = useState(initialOrder);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<string>(initialOrder.createdAt);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/${order.code}`, { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as ApiResponse;
      if (payload.ok && payload.data) {
        setOrder(payload.data);
        setRefreshedAt(new Date().toISOString());
      }
    } catch {
      // offline: biarkan data terakhir tetap tampil
    }
  }, [order.code]);

  useEffect(() => {
    void rememberOrder({
      code: initialOrder.code,
      total: initialOrder.total,
      createdAt: Date.parse(initialOrder.createdAt),
      status: initialOrder.status,
    });
  }, [initialOrder]);

  useEffect(() => {
    if (isTerminal(order.status)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [order.status, refresh]);

  const stepIndex = timelineIndex(order.status);
  const cancelled = order.status === "dibatalkan" || order.status === "refund";
  const paymentNote =
    order.paymentMethod === "transfer" ? notes.transfer : notes.cash;

  const waLink = useMemo(() => {
    const text = `Halo, saya ingin menanyakan pesanan ${order.code} (${formatIDR(order.total)}).`;
    return `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
  }, [order.code, order.total, whatsapp]);

  async function claimPayment() {
    setClaiming(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders/${order.code}/pay`, { method: "POST" });
      const payload = (await response.json()) as ApiResponse;
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Gagal memperbarui status pembayaran.");
        return;
      }
      if (payload.data) setOrder(payload.data);
    } catch {
      setError("Tidak dapat menghubungi server. Coba lagi saat online.");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <section className="relative overflow-hidden rounded-3xl bg-ink p-5 text-cream">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-clay/30 blur-2xl"
        />
        <div className="relative">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">
            Kode pesanan
          </p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="text-[24px] font-bold tracking-tight">{order.code}</p>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(order.code)}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-[10.5px] font-semibold text-cream/80"
            >
              Salin
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${STATUS_TONE[order.status]}`}>
              {STATUS_LABEL[order.status]}
            </span>
            <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10.5px] text-cream/70">
              {ORDER_TYPE_LABEL[order.type]}
              {order.tableCode ? ` · Meja ${order.tableCode}` : ""}
            </span>
          </div>

          <p className="mt-3 text-[11px] text-cream/60">
            Dibuat {formatTime(order.createdAt)} WIB
            {order.status !== "selesai" && !cancelled ? " · diperbarui otomatis" : ""}
          </p>
        </div>
      </section>

      {cancelled ? (
        <p className="rounded-2xl border border-clay/30 bg-clay-soft px-3.5 py-3 text-[12px] font-medium text-clay">
          Pesanan ini {STATUS_LABEL[order.status].toLowerCase()}. Hubungi kasir bila butuh bantuan.
        </p>
      ) : (
        <ol className="card space-y-0 p-3.5">
          {TIMELINE.map((step, index) => {
            const done = stepIndex >= index && stepIndex >= 0;
            const current = stepIndex === index;
            return (
              <li key={step.status} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                      done ? "bg-leaf text-white" : "border border-line bg-white text-muted"
                    }`}
                    aria-hidden="true"
                  >
                    {done ? "✓" : index + 1}
                  </span>
                  {index < TIMELINE.length - 1 ? (
                    <span className={`w-px flex-1 ${done ? "bg-sage" : "bg-line"}`} aria-hidden="true" />
                  ) : null}
                </div>
                <div className={`pb-3 ${done ? "" : "opacity-60"}`}>
                  <p className={`text-[12px] font-semibold ${current ? "text-clay" : ""}`}>
                    {STATUS_LABEL[step.status]}
                  </p>
                  <p className="text-[10.5px] leading-snug text-muted">{step.hint}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <section className="card p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-bold">Pembayaran</h2>
            <p className="mt-0.5 text-[11px] text-muted">{PAYMENT_LABEL[order.paymentMethod]}</p>
          </div>

          {order.type === "delivery" && order.address ? (
            <a
              href={order.address}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block rounded-xl border border-line px-3 py-2 text-[11px] font-semibold text-clay"
            >
              📍 Buka lokasi tujuan pengantaran di Google Maps
            </a>
          ) : null}
          <p className="text-[15px] font-bold">{formatIDR(order.total)}</p>
        </div>

        <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
          {paymentNote}
        </p>

        {order.paymentMethod === "transfer" &&
        (order.status === "menunggu_pembayaran" || order.status === "menunggu_verifikasi") ? (
          <div className="mt-2 rounded-xl border border-line px-3 py-2 text-[11px]">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Rekening toko</p>
            <p className="mt-0.5 font-semibold">{bank.account}</p>
            <p className="text-muted">a.n. {bank.holder}</p>
          </div>
        ) : null}

        {order.status === "menunggu_pembayaran" && order.paymentMethod !== "cash" ? (
          <button
            type="button"
            onClick={claimPayment}
            disabled={claiming}
            className="btn btn-leaf mt-3 w-full"
          >
            {claiming ? "Mengirim…" : "Saya sudah bayar"}
          </button>
        ) : null}

        {order.status === "menunggu_verifikasi" ? (
          <p className="mt-2 text-[11px] font-medium text-clay">
            Kasir sedang memverifikasi pembayaran. Halaman ini akan diperbarui otomatis.
          </p>
        ) : null}

        {order.paymentStatus === "paid" ? (
          <p className="mt-2 text-[11px] font-medium text-leaf">
            Pembayaran diterima{order.paidAt ? ` pukul ${formatTime(order.paidAt)}` : ""}.
          </p>
        ) : null}
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Rincian pesanan</h2>
        <ul className="mt-2 divide-y divide-line-soft">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="text-[12px] font-medium">
                  {item.qty}× {item.name}
                </p>
                <p className="text-[10px] text-muted">
                  {item.section === "cafe" ? "Dapur cafe" : "Rak toko"}
                  {item.options.length > 0
                    ? ` · ${item.options.map((option) => option.label).join(" · ")}`
                    : ""}
                </p>
                {item.note ? <p className="text-[10px] italic text-muted">“{item.note}”</p> : null}
              </div>
              <span className="shrink-0 text-[11.5px] font-semibold">{formatIDR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-2 space-y-1 border-t border-line-soft pt-2 text-[11px]">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd>{formatIDR(order.subtotal)}</dd>
          </div>
          {order.discount > 0 ? (
            <div className="flex justify-between text-leaf">
              <dt>Diskon</dt>
              <dd>−{formatIDR(order.discount)}</dd>
            </div>
          ) : null}
          {order.tax > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Pajak</dt>
              <dd>{formatIDR(order.tax)}</dd>
            </div>
          ) : null}
          {order.serviceFee > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Biaya layanan</dt>
              <dd>{formatIDR(order.serviceFee)}</dd>
            </div>
          ) : null}
          {order.deliveryFee > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Ongkir</dt>
              <dd>{formatIDR(order.deliveryFee)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between pt-1 text-[13px] font-bold">
            <dt>Total</dt>
            <dd>{formatIDR(order.total)}</dd>
          </div>
        </dl>

        {order.note ? (
          <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
            Catatan: {order.note}
          </p>
        ) : null}
      </section>

      <section className="card p-3.5">
        <h2 className="text-[13px] font-bold">Riwayat status</h2>
        <ul className="mt-2 space-y-1.5">
          {[...order.history].reverse().map((entry, index) => (
            <li key={`${entry.status}-${index}`} className="flex items-start justify-between gap-3 text-[11px]">
              <div className="min-w-0">
                <p className="font-medium">{entry.note ?? entry.status}</p>
                <p className="text-[10px] text-muted">oleh {entry.actor}</p>
              </div>
              <span className="shrink-0 text-[10px] text-muted">{formatDateTime(entry.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>

      {error ? (
        <p role="alert" className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-secondary">
          Tanya kasir
        </a>
        <Link href="/menu" className="btn btn-primary">
          Pesan lagi
        </Link>
      </div>

      <p className="text-center text-[10px] text-muted">
        {receiptFooter} · Terakhir diperbarui {formatTime(refreshedAt)} WIB
      </p>
    </div>
  );
}
