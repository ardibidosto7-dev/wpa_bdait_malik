"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DashboardSummary, StaffOrderRow } from "@/lib/orders";
import { formatTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";
import { ACTIVE_ORDER_STATUSES, ORDER_TYPE_LABEL, PAYMENT_LABEL, STATUS_LABEL, STATUS_TONE } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/types";

type Props = {
  initialOrders: StaffOrderRow[];
  initialSummary: DashboardSummary;
  dbReady: boolean;
};

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  menunggu_pembayaran: { status: "diterima", label: "Terima pesanan" },
  dibayar: { status: "diterima", label: "Terima pesanan" },
  menunggu_verifikasi: { status: "diterima", label: "Terima pesanan" },
  diterima: { status: "disiapkan", label: "Mulai siapkan" },
  disiapkan: { status: "siap", label: "Tandai siap" },
  siap: { status: "selesai", label: "Selesaikan" },
};

/** Nada singkat saat ada pesanan baru (tanpa berkas audio). */
function beep() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const context = new Ctor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.35);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.38);
    oscillator.addEventListener("ended", () => void context.close());
  } catch {
    // abaikan bila audio diblokir browser
  }
}

export function KasirBoard({ initialOrders, initialSummary, dbReady }: Props) {
  const [orders, setOrders] = useState(initialOrders);
  const [summary, setSummary] = useState(initialSummary);
  const [filter, setFilter] = useState<"aktif" | "semua">("aktif");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const knownCodes = useRef<Set<string>>(new Set(initialOrders.map((order) => order.code)));
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const refresh = useCallback(async () => {
    try {
      const [ordersResponse, summaryResponse] = await Promise.all([
        fetch("/api/orders?limit=50", { cache: "no-store" }),
        fetch("/api/admin/summary", { cache: "no-store" }),
      ]);
      if (ordersResponse.ok) {
        const payload = (await ordersResponse.json()) as { ok: boolean; data?: StaffOrderRow[] };
        if (payload.ok && payload.data) {
          const incoming = payload.data.filter(
            (order) =>
              !knownCodes.current.has(order.code) &&
              (order.status === "menunggu_pembayaran" || order.status === "menunggu_verifikasi"),
          );
          knownCodes.current = new Set(payload.data.map((order) => order.code));
          setOrders(payload.data);
          if (incoming.length > 0) {
            setNotice(`${incoming.length} pesanan baru masuk: ${incoming[0].code}`);
            if (soundRef.current && document.visibilityState === "visible") beep();
          }
        }
      }
      if (summaryResponse.ok) {
        const payload = (await summaryResponse.json()) as { ok: boolean; data?: DashboardSummary };
        if (payload.ok && payload.data) setSummary(payload.data);
      }
    } catch {
      // biarkan data terakhir
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const visible = useMemo(
    () =>
      filter === "aktif"
        ? orders.filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status))
        : orders,
    [orders, filter],
  );

  async function act(
    order: StaffOrderRow,
    action: "confirm" | "status",
    status?: OrderStatus,
  ) {
    const code = order.code;
    setBusy(`${code}:${action}:${status ?? ""}`);
    setError(null);
    setNotice(null);

    let body: string | undefined;
    if (action === "confirm" && order.paymentMethod === "cash") {
      const answer = window.prompt(
        `Pesanan ${code}\nTotal ${formatIDR(order.total)}\n\nUang tunai diterima (Rp):`,
        String(order.total),
      );
      if (answer === null) {
        setBusy(null);
        return;
      }
      const cashReceived = Math.round(Number(answer.replace(/\D/g, "")));
      if (!Number.isFinite(cashReceived) || cashReceived < order.total) {
        setError("Uang diterima kurang dari total tagihan.");
        setBusy(null);
        return;
      }
      body = JSON.stringify({ cashReceived });
      const change = cashReceived - order.total;
      setNotice(`Kembalian ${formatIDR(change)} untuk ${code}.`);
    } else if (action === "status") {
      body = JSON.stringify({ status });
    }

    try {
      const response = await fetch(
        action === "confirm" ? `/api/orders/${code}/confirm` : `/api/orders/${code}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        },
      );
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Aksi gagal.");
        return;
      }
      await refresh();
    } catch {
      setError("Tidak dapat menghubungi server.");
    } finally {
      setBusy(null);
    }
  }

  async function requestRefund(order: StaffOrderRow) {
    const reason = window.prompt(
      `Ajukan refund untuk ${order.code} (${formatIDR(order.total)})?\nTulis alasan refund:`,
    );
    if (!reason) return;
    setBusy(`${order.code}:refund:`);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/orders/${order.code}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Gagal mengajukan refund.");
        return;
      }
      setNotice(`Refund ${order.code} diajukan. Menunggu persetujuan admin.`);
      await refresh();
    } catch {
      setError("Tidak dapat menghubungi server.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Omzet hari ini", value: formatIDR(summary.revenueToday) },
          { label: "Pesanan", value: String(summary.ordersToday) },
          { label: "Aktif", value: String(summary.activeOrders) },
        ].map((card) => (
          <div key={card.label} className="card px-3 py-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-0.5 text-[14px] font-bold leading-tight">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex gap-1.5">
        <Link
          href="/kasir/pos"
          className="flex-1 rounded-xl bg-clay px-3 py-2 text-center text-[11.5px] font-semibold text-white"
        >
          + Transaksi baru
        </Link>
        <Link
          href="/kasir/shift"
          className="rounded-xl border border-line bg-white px-3 py-2 text-center text-[11.5px] font-semibold text-ink-soft"
        >
          Shift
        </Link>
      </div>

      {!dbReady ? (
        <p className="mt-3 rounded-xl border border-sand bg-peach px-3 py-2 text-[11px] text-ink-soft">
          Mode demo: pesanan belum tersimpan karena konfigurasi database belum diatur.
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex rounded-full border border-line bg-white p-0.5">
          {(["aktif", "semua"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`min-h-8 rounded-full px-3 text-[11px] font-semibold ${
                filter === value ? "bg-ink text-white" : "text-muted"
              }`}
            >
              {value === "aktif" ? "Aktif" : "Semua"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundOn((value) => !value)}
            aria-pressed={soundOn}
            title="Suara notifikasi pesanan baru"
            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
              soundOn ? "border-leaf/40 bg-leaf-soft text-leaf" : "border-line bg-white text-muted"
            }`}
          >
            {soundOn ? "🔔 Nyala" : "🔕 Mati"}
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft"
          >
            Muat ulang
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-2 rounded-xl bg-clay-soft px-3 py-2 text-[11px] text-clay">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-2 rounded-xl bg-leaf-soft px-3 py-2 text-[11px] text-leaf">{notice}</p>
      ) : null}

      {visible.length === 0 ? (
        <div className="card mt-3 px-5 py-8 text-center">
          <p className="text-sm font-semibold">Tidak ada pesanan {filter === "aktif" ? "aktif" : ""}</p>
          <p className="mt-1 text-[11.5px] text-muted">Pesanan baru muncul otomatis di sini.</p>
        </div>
      ) : (
        <ul className="mt-2.5 space-y-2.5">
          {visible.map((order) => {
            const next = NEXT[order.status];
            const unpaid = order.paymentStatus !== "paid" && order.paymentStatus !== "refunded";
            const terminal =
              order.status === "selesai" ||
              order.status === "dibatalkan" ||
              order.status === "refund";
            const canRefund = order.paymentStatus === "paid" && !terminal;
            return (
              <li key={order.code} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-[12px] font-bold">{order.code}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${STATUS_TONE[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      {order.customerName} · {ORDER_TYPE_LABEL[order.type]}
                      {order.tableCode ? ` ${order.tableCode}` : ""} · {order.itemCount} item ·{" "}
                      {formatTime(order.createdAt)}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {PAYMENT_LABEL[order.paymentMethod]} ·{" "}
                      {order.paymentStatus === "paid" ? (
                        <span className="font-semibold text-leaf">lunas</span>
                      ) : order.paymentStatus === "refunded" ? (
                        "refund"
                      ) : (
                        <span className="font-semibold text-clay">belum dibayar</span>
                      )}
                    </p>
                    {order.type === "delivery" && order.address ? (
                      <a
                        href={order.address}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 block text-[10.5px] font-semibold text-clay underline"
                      >
                        📍 Buka lokasi pengantaran
                      </a>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-[13px] font-bold">{formatIDR(order.total)}</p>
                </div>

                {!terminal ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {unpaid ? (
                      <button
                        type="button"
                        disabled={busy === `${order.code}:confirm:`}
                        onClick={() => void act(order, "confirm")}
                        className="rounded-lg bg-leaf px-2.5 py-1.5 text-[10.5px] font-semibold text-white disabled:opacity-50"
                      >
                        {order.paymentMethod === "cash" ? "Terima tunai" : "Konfirmasi bayar"}
                      </button>
                    ) : null}
                    {next ? (
                      <button
                        type="button"
                        disabled={busy === `${order.code}:status:${next.status}`}
                        onClick={() => void act(order, "status", next.status)}
                        className="rounded-lg bg-ink px-2.5 py-1.5 text-[10.5px] font-semibold text-white disabled:opacity-50"
                      >
                        {next.label}
                      </button>
                    ) : null}
                    {canRefund ? (
                      <button
                        type="button"
                        disabled={busy === `${order.code}:refund:`}
                        onClick={() => void requestRefund(order)}
                        className="rounded-lg border border-line px-2.5 py-1.5 text-[10.5px] font-semibold text-muted disabled:opacity-50"
                      >
                        Ajukan refund
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy === `${order.code}:status:dibatalkan`}
                      onClick={() => {
                        if (window.confirm(`Batalkan pesanan ${order.code}?`)) {
                          void act(order, "status", "dibatalkan");
                        }
                      }}
                      className="rounded-lg border border-line px-2.5 py-1.5 text-[10.5px] font-semibold text-muted disabled:opacity-50"
                    >
                      Batalkan
                    </button>
                    <Link
                      href={`/pesanan/${order.code}`}
                      target="_blank"
                      className="rounded-lg border border-line px-2.5 py-1.5 text-[10.5px] font-semibold text-muted"
                    >
                      Rincian
                    </Link>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
