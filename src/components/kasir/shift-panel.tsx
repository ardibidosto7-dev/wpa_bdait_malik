"use client";

import { useState } from "react";
import type { Shift, ShiftSummary } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatDateTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";

type Props = {
  initialShift: Shift | null;
  initialSummary: ShiftSummary | null;
  initialHistory: Shift[];
  dbReady: boolean;
  isAdmin: boolean;
};

type ShiftResponse = { current: Shift | null; summary: ShiftSummary | null; history: Shift[] };

function tone(difference: number | null): string {
  if (difference === null) return "text-muted";
  if (difference === 0) return "text-leaf";
  return difference > 0 ? "text-ink-soft" : "text-clay";
}

export function ShiftPanel({
  initialShift,
  initialSummary,
  initialHistory,
  dbReady,
  isAdmin,
}: Props) {
  const [shift, setShift] = useState(initialShift);
  const [summary, setSummary] = useState(initialSummary);
  const [history, setHistory] = useState(initialHistory);
  const [openingCash, setOpeningCash] = useState("100000");
  const [closingCash, setClosingCash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function reload() {
    const data = await apiRequest<ShiftResponse>("/api/shifts");
    setShift(data.current);
    setSummary(data.summary);
    setHistory(data.history);
  }

  async function open(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest<Shift>("/api/shifts", {
        method: "POST",
        body: JSON.stringify({ openingCash: Number(openingCash) || 0 }),
      });
      setNotice("Shift dibuka. Selamat bekerja!");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal membuka shift.");
    } finally {
      setBusy(false);
    }
  }

  async function close(event: React.FormEvent) {
    event.preventDefault();
    if (!shift) return;
    if (!window.confirm(`Tutup shift #${shift.id}? Pastikan uang fisik sudah dihitung.`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const closed = await apiRequest<Shift>(`/api/shifts/${shift.id}/close`, {
        method: "POST",
        body: JSON.stringify({ closingCash: Number(closingCash) || 0 }),
      });
      setNotice(
        `Shift #${closed.id} ditutup. Selisih kas ${formatIDR(closed.difference ?? 0)}.`,
      );
      setClosingCash("");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menutup shift.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {!dbReady ? (
        <p className="rounded-xl border border-sand bg-peach px-3 py-2 text-[11.5px] text-ink-soft">
          Mode demo: buka/tutup shift butuh konfigurasi database.
        </p>
      ) : null}
      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {shift ? (
        <>
          <section className="rounded-3xl bg-ink p-4 text-cream">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">Shift terbuka</p>
              <span className="rounded-full bg-leaf px-2 py-0.5 text-[9.5px] font-bold">#{shift.id}</span>
            </div>
            <p className="mt-1.5 text-[20px] font-bold">{shift.userName}</p>
            <p className="text-[11px] text-cream/70">Dibuka {formatDateTime(shift.openedAt)}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-[11px] text-cream/70">
              <span>
                <strong className="block text-[13px] text-cream">{formatIDR(shift.openingCash)}</strong>
                modal awal
              </span>
              <span>
                <strong className="block text-[13px] text-cream">{summary?.orders ?? 0}</strong>
                transaksi
              </span>
            </div>
          </section>

          <section className="card p-3.5">
            <h2 className="text-[13px] font-bold">Ringkasan kas</h2>
            <ul className="mt-2 space-y-1 text-[11.5px]">
              <li className="flex justify-between">
                <span className="text-muted">Modal awal</span>
                <span className="font-semibold">{formatIDR(shift.openingCash)}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Penjualan tunai</span>
                <span className="font-semibold">{formatIDR(summary?.cashSales ?? 0)}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Refund tunai</span>
                <span className="font-semibold text-clay">−{formatIDR(summary?.refunds ?? 0)}</span>
              </li>
              <li className="flex justify-between border-t border-line-soft pt-1.5 text-[12.5px] font-bold">
                <span>Kas seharusnya</span>
                <span>{formatIDR(summary?.expectedCash ?? shift.openingCash)}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Penjualan transfer</span>
                <span className="font-semibold">{formatIDR(summary?.transferSales ?? 0)}</span>
              </li>
            </ul>
          </section>

          <form onSubmit={close} className="card space-y-2.5 p-3.5">
            <h2 className="text-[13px] font-bold">Tutup shift</h2>
            <label>
              <span className="label">Uang fisik dihitung (Rp)</span>
              <input
                type="number"
                min={0}
                value={closingCash}
                onChange={(event) => setClosingCash(event.target.value)}
                className="field"
                required
                placeholder={String(summary?.expectedCash ?? shift.openingCash)}
              />
            </label>
            {closingCash ? (
              <p className="text-[11px] text-muted">
                Selisih:{" "}
                <span
                  className={`font-semibold ${tone(
                    Math.round(Number(closingCash)) - (summary?.expectedCash ?? shift.openingCash),
                  )}`}
                >
                  {formatIDR(
                    Math.round(Number(closingCash)) - (summary?.expectedCash ?? shift.openingCash),
                  )}
                </span>
              </p>
            ) : null}
            <button type="submit" disabled={busy || !dbReady} className="btn btn-primary w-full">
              {busy ? "Memproses…" : "Tutup shift"}
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={open} className="card space-y-2.5 p-3.5">
          <h2 className="text-[13px] font-bold">Buka shift</h2>
          <p className="text-[11.5px] leading-relaxed text-muted">
            Hitung uang modal di laci kasir. Transaksi POS hanya bisa dilakukan saat shift terbuka.
          </p>
          <label>
            <span className="label">Modal awal (Rp)</span>
            <input
              type="number"
              min={0}
              value={openingCash}
              onChange={(event) => setOpeningCash(event.target.value)}
              className="field"
              required
            />
          </label>
          <button type="submit" disabled={busy || !dbReady} className="btn btn-primary w-full">
            {busy ? "Membuka…" : "Buka shift"}
          </button>
        </form>
      )}

      <section className="card p-3">
        <h2 className="text-[13px] font-bold">{isAdmin ? "Riwayat shift semua kasir" : "Riwayat shift saya"}</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-[11.5px] text-muted">Belum ada shift tercatat.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line-soft">
            {history.map((item) => (
              <li key={item.id} className="py-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    #{item.id} · {item.userName}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                      item.status === "open" ? "bg-leaf-soft text-leaf" : "bg-paper text-muted"
                    }`}
                  >
                    {item.status === "open" ? "terbuka" : "tutup"}
                  </span>
                </div>
                <p className="text-[10px] text-muted">
                  {formatDateTime(item.openedAt)}
                  {item.closedAt ? ` → ${formatDateTime(item.closedAt)}` : ""}
                </p>
                {item.status === "closed" ? (
                  <p className="text-[10px] text-muted">
                    Modal {formatIDR(item.openingCash)} · kas {formatIDR(item.closingCash ?? 0)} ·
                    selisih{" "}
                    <span className={`font-semibold ${tone(item.difference)}`}>
                      {formatIDR(item.difference ?? 0)}
                    </span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
