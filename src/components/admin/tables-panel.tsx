"use client";

import { useState } from "react";
import type { AdminTable } from "@/lib/admin";
import { apiRequest } from "@/lib/client-api";

type Props = { initialTables: AdminTable[]; dbReady: boolean };

type Draft = { id?: number; code: string; name: string; seats: string; active: boolean };

const EMPTY: Draft = { code: "", name: "", seats: "4", active: true };

export function TablesPanel({ initialTables, dbReady }: Props) {
  const [tables, setTables] = useState(initialTables);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [qr, setQr] = useState<{ code: string; url: string; dataUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function reload() {
    setTables(await apiRequest<AdminTable[]>("/api/admin/tables"));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(draft.id ? `/api/admin/tables/${draft.id}` : "/api/admin/tables", {
        method: draft.id ? "PATCH" : "POST",
        body: JSON.stringify({
          code: draft.code,
          name: draft.name,
          seats: Number(draft.seats) || 4,
          active: draft.active,
        }),
      });
      setNotice(draft.id ? "Meja diperbarui." : "Meja ditambahkan.");
      setDraft(null);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan meja.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(table: AdminTable) {
    if (!window.confirm(`Nonaktifkan ${table.name}? QR lama tidak akan bisa dipakai lagi.`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/tables/${table.id}`, { method: "DELETE" });
      setNotice("Meja dinonaktifkan.");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menonaktifkan meja.");
    } finally {
      setBusy(false);
    }
  }

  async function showQr(table: AdminTable) {
    setBusy(true);
    setError(null);
    try {
      const origin = window.location.origin;
      const data = await apiRequest<{ code: string; url: string; dataUrl: string }>(
        `/api/admin/tables/${table.id}/qr?origin=${encodeURIComponent(origin)}`,
      );
      setQr(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal membuat QR.");
    } finally {
      setBusy(false);
    }
  }

  function printQr() {
    if (!qr) return;
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>QR ${qr.code}</title>
      <style>
        body{font-family:system-ui,sans-serif;text-align:center;padding:24px;color:#30251f}
        h1{font-size:18px;margin:0 0 4px}
        p{font-size:12px;color:#786d63;margin:0 0 16px}
        img{width:320px;height:320px}
        .code{font-size:28px;font-weight:700;margin-top:8px}
      </style></head><body>
      <h1>cafe bdait malik</h1>
      <p>Scan untuk pesan dari meja</p>
      <img src="${qr.dataUrl}" alt="QR meja ${qr.code}" />
      <div class="code">Meja ${qr.code}</div>
      <p style="margin-top:12px">${qr.url}</p>
      <script>window.onload=function(){window.print()}<\/script>
      </body></html>`);
    win.document.close();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-bold">Meja &amp; QR</h2>
          <p className="text-[11px] text-muted">{tables.filter((table) => table.active).length} meja aktif</p>
        </div>
        <button
          type="button"
          onClick={() => setDraft({ ...EMPTY })}
          disabled={!dbReady}
          className="btn btn-primary min-h-9 px-3 text-[12px]"
        >
          + Meja
        </button>
      </div>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {draft ? (
        <form onSubmit={save} className="card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">{draft.id ? "Edit meja" : "Meja baru"}</h3>
            <button type="button" onClick={() => setDraft(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label>
              <span className="label">Kode</span>
              <input
                value={draft.code}
                onChange={(event) => setDraft({ ...draft, code: event.target.value.toUpperCase() })}
                className="field uppercase"
                required
                maxLength={8}
                placeholder="01"
              />
            </label>
            <label className="col-span-2">
              <span className="label">Nama</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className="field"
                maxLength={40}
                placeholder="Meja teras"
              />
            </label>
            <label>
              <span className="label">Kursi</span>
              <input
                type="number"
                min={1}
                max={50}
                value={draft.seats}
                onChange={(event) => setDraft({ ...draft, seats: event.target.value })}
                className="field"
              />
            </label>
            <label className="col-span-2 flex items-end gap-1.5 pb-3 text-[11.5px]">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
              />
              Aktif
            </label>
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Menyimpan…" : "Simpan meja"}
          </button>
        </form>
      ) : null}

      {qr ? (
        <div className="card p-3.5 text-center">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">QR Meja {qr.code}</h3>
            <button type="button" onClick={() => setQr(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr.dataUrl} alt={`QR meja ${qr.code}`} className="mx-auto mt-2 size-48" />
          <p className="mt-1 break-all text-[10px] text-muted">{qr.url}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void navigator.clipboard?.writeText(qr.url)} className="btn btn-secondary min-h-9 text-[12px]">
              Salin tautan
            </button>
            <button type="button" onClick={printQr} className="btn btn-primary min-h-9 text-[12px]">
              Cetak QR
            </button>
          </div>
        </div>
      ) : null}

      <ul className="grid grid-cols-2 gap-2">
        {tables.map((table) => (
          <li key={table.id} className={`card p-3 ${table.active ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[18px] font-bold leading-none">{table.code}</p>
                <p className="mt-1 text-[10.5px] text-muted">{table.name}</p>
                <p className="text-[10px] text-muted">{table.seats} kursi{table.active ? "" : " · nonaktif"}</p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void showQr(table)}
                disabled={busy || !dbReady}
                className="rounded-lg bg-ink px-2 py-1 text-[10px] font-semibold text-white"
              >
                QR
              </button>
              <button
                type="button"
                onClick={() => setDraft({ id: table.id, code: table.code, name: table.name, seats: String(table.seats), active: table.active })}
                className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-ink-soft"
              >
                Edit
              </button>
              {table.active ? (
                <button
                  type="button"
                  onClick={() => void remove(table)}
                  disabled={busy}
                  className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-muted"
                >
                  Off
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
