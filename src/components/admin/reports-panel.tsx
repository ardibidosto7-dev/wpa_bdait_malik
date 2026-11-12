"use client";

import { useState } from "react";
import type { ReportData } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatIDR } from "@/lib/money";

type Props = { initialReport: ReportData };

function Bars({ rows, money = true }: { rows: { label: string; amount: number; count: number }[]; money?: boolean }) {
  const max = Math.max(1, ...rows.map((row) => row.amount));
  return (
    <ul className="mt-2 space-y-1.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex justify-between text-[11px]">
            <span className="text-ink-soft">{row.label}</span>
            <span className="font-semibold">{money ? formatIDR(row.amount) : row.count}</span>
          </div>
          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-paper">
            <div className="h-full rounded-full bg-clay/70" style={{ width: `${Math.max(4, (row.amount / max) * 100)}%` }} />
          </div>
        </li>
      ))}
      {rows.length === 0 ? <li className="text-[11px] text-muted">Belum ada data.</li> : null}
    </ul>
  );
}

export function ReportsPanel({ initialReport }: Props) {
  const [report, setReport] = useState(initialReport);
  const [from, setFrom] = useState(initialReport.range.from);
  const [to, setTo] = useState(initialReport.range.to);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(event?: React.FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setReport(await apiRequest<ReportData>(`/api/admin/reports?from=${from}&to=${to}`));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat laporan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[15px] font-bold">Laporan penjualan</h2>
        <p className="text-[11px] text-muted">{report.range.label} · hanya pesanan lunas</p>
      </div>

      <form onSubmit={load} className="card flex flex-wrap items-end gap-2 p-3">
        <label className="min-w-0 flex-1">
          <span className="label">Dari</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="field" />
        </label>
        <label className="min-w-0 flex-1">
          <span className="label">Sampai</span>
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="field" />
        </label>
        <button type="submit" disabled={busy} className="btn btn-primary min-h-9 px-3 text-[12px]">
          {busy ? "Memuat…" : "Tampilkan"}
        </button>
        <a
          href={`/api/admin/reports/export?from=${from}&to=${to}`}
          className="btn btn-secondary min-h-9 px-3 text-[12px]"
        >
          Unduh CSV
        </a>
      </form>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}

      <div className="rounded-3xl bg-ink p-4 text-cream">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">Omzet lunas</p>
        <p className="mt-1 text-[26px] font-bold tracking-tight">{formatIDR(report.totals.revenue)}</p>
        <div className="mt-3 grid grid-cols-3 gap-3 text-[11px] text-cream/70">
          <span>
            <strong className="block text-cream">{report.totals.orders}</strong>
            pesanan
          </span>
          <span>
            <strong className="block text-cream">{formatIDR(report.totals.average)}</strong>
            rata-rata
          </span>
          <span>
            <strong className="block text-cream">{formatIDR(report.totals.grossProfit)}</strong>
            laba kotor
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Cafe</p>
          <p className="mt-0.5 text-[14px] font-bold">{formatIDR(report.totals.cafeRevenue)}</p>
        </div>
        <div className="card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Kelontong</p>
          <p className="mt-0.5 text-[14px] font-bold">{formatIDR(report.totals.tokoRevenue)}</p>
        </div>
        <div className="card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Diskon</p>
          <p className="mt-0.5 text-[14px] font-bold">{formatIDR(report.totals.discount)}</p>
        </div>
        <div className="card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Pajak + layanan</p>
          <p className="mt-0.5 text-[14px] font-bold">{formatIDR(report.totals.tax + report.totals.service)}</p>
        </div>
      </div>

      {report.pendingRefunds > 0 ? (
        <p className="rounded-xl border border-sand bg-peach px-3 py-2 text-[11.5px] text-ink-soft">
          {report.pendingRefunds} permintaan refund menunggu persetujuan admin.
        </p>
      ) : null}

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Penjualan harian</h3>
        <Bars rows={report.daily} />
      </section>

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Per kategori</h3>
        <Bars rows={report.byCategory} />
      </section>

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Metode pembayaran</h3>
        <Bars rows={report.byPayment} />
      </section>

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Per kasir</h3>
        <Bars rows={report.byCashier} />
      </section>

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Produk terlaris</h3>
        {report.topProducts.length === 0 ? (
          <p className="mt-1.5 text-[11px] text-muted">Belum ada penjualan.</p>
        ) : (
          <ol className="mt-2 space-y-1.5">
            {report.topProducts.map((product, index) => (
              <li key={product.name} className="flex items-center gap-2 text-[11.5px]">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-paper text-[10px] font-bold">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">{product.name}</span>
                <span className="text-muted">{product.qty}×</span>
                <span className="font-semibold">{formatIDR(product.revenue)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="card p-3.5">
        <h3 className="text-[13px] font-bold">Stok menipis</h3>
        {report.lowStock.length === 0 ? (
          <p className="mt-1.5 text-[11px] text-muted">Semua stok aman.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line-soft">
            {report.lowStock.map((item) => (
              <li key={item.name} className="flex items-center justify-between py-1.5 text-[11.5px]">
                <span>{item.name}</span>
                <span className="font-semibold text-clay">
                  {item.stock} / min {item.minStock}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
