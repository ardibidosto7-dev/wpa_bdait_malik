"use client";

import { useMemo, useState } from "react";
import type { CustomerRow } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatDateTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";

type Props = { initialCustomers: CustomerRow[]; loyaltyRate: string; dbReady: boolean };

export function CustomersPanel({ initialCustomers, loyaltyRate, dbReady }: Props) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<CustomerRow | null>(null);
  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter(
      (customer) =>
        customer.name.toLowerCase().includes(term) || customer.phone.toLowerCase().includes(term),
    );
  }, [customers, query]);

  async function reload() {
    setCustomers(await apiRequest<CustomerRow[]>("/api/admin/customers?limit=100"));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/admin/loyalty", {
        method: "POST",
        body: JSON.stringify({ phone: target.phone, points: Number(points), note }),
      });
      setNotice(`Poin ${target.name} diperbarui.`);
      setTarget(null);
      setPoints("");
      setNote("");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyesuaikan poin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[15px] font-bold">Pelanggan &amp; loyalitas</h2>
        <p className="text-[11px] text-muted">
          {customers.length} pelanggan dengan nomor HP · {loyaltyRate} poin per Rp1.000
        </p>
      </div>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {target ? (
        <form onSubmit={submit} className="card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">
              Poin · {target.name} ({target.phone})
            </h3>
            <button type="button" onClick={() => setTarget(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>
          <p className="text-[11px] text-muted">Saldo saat ini {target.points} poin. Isi negatif untuk mengurangi.</p>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="label">Jumlah poin</span>
              <input
                type="number"
                value={points}
                onChange={(event) => setPoints(event.target.value)}
                className="field"
                required
              />
            </label>
            <label>
              <span className="label">Catatan</span>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="field"
                maxLength={160}
                placeholder="Tukar hadiah / koreksi"
              />
            </label>
          </div>
          <button type="submit" disabled={busy || !dbReady} className="btn btn-primary w-full">
            {busy ? "Menyimpan…" : "Simpan poin"}
          </button>
        </form>
      ) : null}

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Cari nama atau nomor HP…"
        className="field"
        aria-label="Cari pelanggan"
      />

      <ul className="space-y-2">
        {visible.map((customer) => (
          <li key={customer.phone} className="card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold">{customer.name}</p>
                <p className="text-[10.5px] text-muted">{customer.phone}</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  {customer.orders} pesanan · belanja {formatIDR(customer.totalSpent)} · terakhir{" "}
                  {formatDateTime(customer.lastOrderAt)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-[10.5px] font-semibold text-leaf">
                  {customer.points} poin
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTarget(customer);
                    setPoints("");
                    setNote("");
                  }}
                  className="mt-1.5 block text-[10.5px] font-semibold text-clay"
                >
                  Atur poin
                </button>
              </div>
            </div>
          </li>
        ))}
        {visible.length === 0 ? (
          <li className="card px-4 py-6 text-center text-[11.5px] text-muted">
            Belum ada pelanggan yang meninggalkan nomor HP.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
