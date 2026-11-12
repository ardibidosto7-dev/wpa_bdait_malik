"use client";

import { useState } from "react";
import type { Promo } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatIDR } from "@/lib/money";

type Props = { initialPromos: Promo[]; dbReady: boolean };

type Draft = {
  id?: number;
  code: string;
  title: string;
  type: "percent" | "amount";
  value: string;
  maxDiscount: string;
  minSpend: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  active: boolean;
};

const EMPTY: Draft = {
  code: "",
  title: "",
  type: "percent",
  value: "",
  maxDiscount: "0",
  minSpend: "0",
  startsAt: "",
  endsAt: "",
  usageLimit: "0",
  active: true,
};

function toInput(value: string | null): string {
  if (!value) return "";
  return value.slice(0, 16);
}

export function PromosPanel({ initialPromos, dbReady }: Props) {
  const [promos, setPromos] = useState(initialPromos);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startCreate() {
    setDraft({ ...EMPTY });
    setError(null);
    setNotice(null);
  }

  function startEdit(promo: Promo) {
    setDraft({
      id: promo.id,
      code: promo.code,
      title: promo.title,
      type: promo.type,
      value: String(promo.value),
      maxDiscount: String(promo.maxDiscount),
      minSpend: String(promo.minSpend),
      startsAt: toInput(promo.startsAt),
      endsAt: toInput(promo.endsAt),
      usageLimit: String(promo.usageLimit),
      active: promo.active,
    });
    setError(null);
    setNotice(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        code: draft.code,
        title: draft.title,
        type: draft.type,
        value: Number(draft.value) || 0,
        maxDiscount: Number(draft.maxDiscount) || 0,
        minSpend: Number(draft.minSpend) || 0,
        startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : undefined,
        endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : undefined,
        usageLimit: Number(draft.usageLimit) || 0,
        active: draft.active,
      };
      const next = await apiRequest<Promo[]>(draft.id ? `/api/admin/promos/${draft.id}` : "/api/admin/promos", {
        method: draft.id ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      if (Array.isArray(next)) setPromos(next);
      else setPromos(await apiRequest<Promo[]>("/api/admin/promos"));
      setNotice(draft.id ? "Promo diperbarui." : "Promo dibuat.");
      setDraft(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan promo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(promo: Promo) {
    if (!window.confirm(`Hapus promo ${promo.code}?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/promos/${promo.id}`, { method: "DELETE" });
      setPromos(await apiRequest<Promo[]>("/api/admin/promos"));
      setNotice("Promo dihapus.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menghapus promo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-bold">Promo &amp; voucher</h2>
          <p className="text-[11px] text-muted">{promos.filter((promo) => promo.active).length} promo aktif</p>
        </div>
        <button type="button" onClick={startCreate} disabled={!dbReady} className="btn btn-primary min-h-9 px-3 text-[12px]">
          + Promo
        </button>
      </div>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {draft ? (
        <form onSubmit={save} className="card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">{draft.id ? "Edit promo" : "Promo baru"}</h3>
            <button type="button" onClick={() => setDraft(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="label">Kode</span>
              <input
                value={draft.code}
                onChange={(event) => setDraft({ ...draft, code: event.target.value.toUpperCase() })}
                className="field uppercase"
                required
                maxLength={32}
              />
            </label>
            <label>
              <span className="label">Tipe</span>
              <select
                value={draft.type}
                onChange={(event) => setDraft({ ...draft, type: event.target.value as "percent" | "amount" })}
                className="field"
              >
                <option value="percent">Persen (%)</option>
                <option value="amount">Nominal (Rp)</option>
              </select>
            </label>
            <label className="col-span-2">
              <span className="label">Judul promo</span>
              <input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                className="field"
                required
                maxLength={120}
              />
            </label>
            <label>
              <span className="label">Nilai</span>
              <input
                type="number"
                min={1}
                value={draft.value}
                onChange={(event) => setDraft({ ...draft, value: event.target.value })}
                className="field"
                required
              />
            </label>
            <label>
              <span className="label">Maks. diskon</span>
              <input
                type="number"
                min={0}
                value={draft.maxDiscount}
                onChange={(event) => setDraft({ ...draft, maxDiscount: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Min. belanja</span>
              <input
                type="number"
                min={0}
                value={draft.minSpend}
                onChange={(event) => setDraft({ ...draft, minSpend: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Kuota pakai (0 = tanpa batas)</span>
              <input
                type="number"
                min={0}
                value={draft.usageLimit}
                onChange={(event) => setDraft({ ...draft, usageLimit: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Mulai</span>
              <input
                type="datetime-local"
                value={draft.startsAt}
                onChange={(event) => setDraft({ ...draft, startsAt: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Berakhir</span>
              <input
                type="datetime-local"
                value={draft.endsAt}
                onChange={(event) => setDraft({ ...draft, endsAt: event.target.value })}
                className="field"
              />
            </label>
          </div>
          <label className="flex items-center gap-1.5 text-[11.5px]">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
            />
            Aktif
          </label>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Menyimpan…" : "Simpan promo"}
          </button>
        </form>
      ) : null}

      <ul className="space-y-2">
        {promos.map((promo) => (
          <li key={promo.id} className="card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-mono text-[12px] font-bold">{promo.code}</p>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                      promo.active ? "bg-leaf-soft text-leaf" : "bg-paper text-muted"
                    }`}
                  >
                    {promo.active ? "aktif" : "nonaktif"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px]">{promo.title}</p>
                <p className="text-[10.5px] text-muted">
                  {promo.type === "percent" ? `${promo.value}%` : formatIDR(promo.value)}
                  {promo.maxDiscount > 0 ? ` · maks ${formatIDR(promo.maxDiscount)}` : ""}
                  {promo.minSpend > 0 ? ` · min ${formatIDR(promo.minSpend)}` : ""}
                  {promo.usageLimit > 0 ? ` · kuota ${promo.usedCount}/${promo.usageLimit}` : ` · terpakai ${promo.usedCount}`}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <button type="button" onClick={() => startEdit(promo)} className="text-[10.5px] font-semibold text-clay">
                  Edit
                </button>
                <button type="button" onClick={() => void remove(promo)} disabled={busy} className="text-[10.5px] text-muted">
                  Hapus
                </button>
              </div>
            </div>
          </li>
        ))}
        {promos.length === 0 ? (
          <li className="card px-4 py-6 text-center text-[11.5px] text-muted">Belum ada promo.</li>
        ) : null}
      </ul>
    </div>
  );
}
