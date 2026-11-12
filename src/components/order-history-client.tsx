"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { forgetOrder, listRememberedOrders } from "@/lib/offline-db";
import { formatDateTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/order-status";
import type { Order, OrderStatus } from "@/lib/types";

type Row = {
  code: string;
  total: number;
  createdAt: number;
  status: OrderStatus;
};

export function OrderHistoryClient() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const remembered = await listRememberedOrders();
      let codes: string[] = [];
      try {
        const raw = window.localStorage.getItem("bdm-order-codes");
        codes = raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        codes = [];
      }

      const map = new Map<string, Row>();
      for (const entry of remembered) {
        map.set(entry.code, {
          code: entry.code,
          total: entry.total,
          createdAt: entry.createdAt,
          status: entry.status as OrderStatus,
        });
      }
      for (const code of codes) {
        if (!map.has(code)) map.set(code, { code, total: 0, createdAt: 0, status: "menunggu_pembayaran" });
      }

      const initial = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
      if (active) {
        setRows(initial);
        setLoading(false);
      }

      await Promise.all(
        initial.slice(0, 8).map(async (row) => {
          try {
            const response = await fetch(`/api/orders/${row.code}`, { cache: "no-store" });
            if (!response.ok) return;
            const payload = (await response.json()) as { ok: boolean; data?: Order };
            if (!payload.ok || !payload.data) return;
            const order = payload.data;
            if (!active) return;
            setRows((current) =>
              current.map((item) =>
                item.code === order.code
                  ? {
                      code: order.code,
                      total: order.total,
                      createdAt: Date.parse(order.createdAt),
                      status: order.status,
                    }
                  : item,
              ),
            );
          } catch {
            // offline: tampilkan data lokal
          }
        }),
      );
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="pb-4">
      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          const code = query.trim().toUpperCase();
          if (!code) return;
          setNotFound(false);
          router.push(`/pesanan/${encodeURIComponent(code)}`);
        }}
      >
        <label htmlFor="kode" className="label">
          Cek kode pesanan
        </label>
        <div className="flex gap-2">
          <input
            id="kode"
            value={query}
            onChange={(event) => setQuery(event.target.value.toUpperCase())}
            placeholder="BDM-260113-ABCD"
            className="field flex-1 font-mono text-[12.5px]"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-secondary shrink-0 px-4">
            Cek
          </button>
        </div>
        {notFound ? <p className="mt-1 text-[11px] text-clay">Kode tidak ditemukan.</p> : null}
      </form>

      <div className="mt-6 flex items-baseline justify-between">
        <h2 className="section-title">Pesanan di perangkat ini</h2>
        <span className="text-[10.5px] text-muted">{rows.length} pesanan</span>
      </div>

      {loading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="card mt-3 px-5 py-8 text-center">
          <span className="text-2xl" aria-hidden="true">
            🧾
          </span>
          <p className="mt-2 text-sm font-semibold">Belum ada riwayat</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Pesanan yang kamu buat di perangkat ini akan muncul otomatis, tanpa perlu akun.
          </p>
          <Link href="/menu" className="btn btn-primary mt-4">
            Mulai pesan
          </Link>
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row.code} className="card overflow-hidden">
              <Link href={`/pesanan/${row.code}`} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[12px] font-semibold tracking-tight">{row.code}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {row.createdAt ? formatDateTime(new Date(row.createdAt).toISOString()) : "Baru saja"}
                  </p>
                  <span
                    className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_TONE[row.status]}`}
                  >
                    {STATUS_LABEL[row.status]}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-[12.5px] font-bold">{row.total ? formatIDR(row.total) : "—"}</p>
                  <p className="mt-0.5 text-[10px] text-clay">Lihat status</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await forgetOrder(row.code);
                  try {
                    const raw = window.localStorage.getItem("bdm-order-codes");
                    const codes: string[] = raw ? JSON.parse(raw) : [];
                    window.localStorage.setItem(
                      "bdm-order-codes",
                      JSON.stringify(codes.filter((code) => code !== row.code)),
                    );
                  } catch {
                    // abaikan
                  }
                  setRows((current) => current.filter((item) => item.code !== row.code));
                }}
                className="w-full border-t border-line-soft px-3 py-1.5 text-left text-[10.5px] font-medium text-muted"
              >
                Hapus dari riwayat perangkat
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
