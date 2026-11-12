"use client";

import { useState } from "react";
import type { RefundRequest } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatDateTime } from "@/lib/datetime";
import { formatIDR } from "@/lib/money";

type Props = { initialRefunds: RefundRequest[]; dbReady: boolean };

const STATUS_TONE: Record<RefundRequest["status"], string> = {
  menunggu: "bg-peach text-clay",
  disetujui: "bg-leaf-soft text-leaf",
  ditolak: "bg-paper text-muted",
};

export function RefundsPanel({ initialRefunds, dbReady }: Props) {
  const [refunds, setRefunds] = useState(initialRefunds);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function decide(refund: RefundRequest, decision: "disetujui" | "ditolak") {
    setBusy(refund.id);
    setError(null);
    try {
      await apiRequest(`/api/admin/refunds/${refund.id}`, {
        method: "POST",
        body: JSON.stringify({ decision, note: notes[refund.id] ?? "" }),
      });
      setRefunds(await apiRequest<RefundRequest[]>("/api/admin/refunds"));
      setNotice(decision === "disetujui" ? "Refund disetujui, stok dikembalikan." : "Refund ditolak.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memproses refund.");
    } finally {
      setBusy(null);
    }
  }

  const pending = refunds.filter((refund) => refund.status === "menunggu");
  const decided = refunds.filter((refund) => refund.status !== "menunggu");

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[15px] font-bold">Refund &amp; void</h2>
        <p className="text-[11px] text-muted">{pending.length} menunggu persetujuan admin</p>
      </div>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {pending.length === 0 ? (
        <p className="card px-4 py-6 text-center text-[11.5px] text-muted">
          Tidak ada permintaan refund yang menunggu.
        </p>
      ) : (
        <ul className="space-y-2">
          {pending.map((refund) => (
            <li key={refund.id} className="card space-y-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[12px] font-bold">{refund.orderCode}</p>
                  <p className="text-[11px] text-muted">
                    {refund.customerName} · {formatIDR(refund.total)}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${STATUS_TONE[refund.status]}`}>
                  menunggu
                </span>
              </div>
              <p className="rounded-xl bg-paper px-2.5 py-2 text-[11px] text-ink-soft">{refund.reason}</p>
              <p className="text-[10px] text-muted">
                Diminta {refund.requestedBy} · {formatDateTime(refund.createdAt)}
              </p>
              <input
                value={notes[refund.id] ?? ""}
                onChange={(event) => setNotes({ ...notes, [refund.id]: event.target.value })}
                placeholder="Catatan keputusan (opsional)"
                className="field"
                maxLength={255}
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void decide(refund, "disetujui")}
                  disabled={busy === refund.id || !dbReady}
                  className="btn btn-leaf min-h-9 text-[12px]"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  onClick={() => void decide(refund, "ditolak")}
                  disabled={busy === refund.id || !dbReady}
                  className="btn btn-secondary min-h-9 text-[12px]"
                >
                  Tolak
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {decided.length > 0 ? (
        <section className="card p-3">
          <h3 className="text-[12.5px] font-bold">Riwayat keputusan</h3>
          <ul className="mt-2 divide-y divide-line-soft">
            {decided.map((refund) => (
              <li key={refund.id} className="py-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold">{refund.orderCode}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${STATUS_TONE[refund.status]}`}>
                    {refund.status}
                  </span>
                </div>
                <p className="text-[10px] text-muted">
                  {refund.decidedBy ?? "-"} · {refund.decidedAt ? formatDateTime(refund.decidedAt) : "-"}
                  {refund.decisionNote ? ` · ${refund.decisionNote}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
