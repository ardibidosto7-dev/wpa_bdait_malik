"use client";

import { useEffect, useState } from "react";
import { useCartStore } from "@/lib/cart-store";
import type { StoreTable } from "@/lib/types";

export function TablePicker({ tables, initialOpen = false }: { tables: StoreTable[]; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const tableCode = useCartStore((state) => state.tableCode);
  const setTableCode = useCartStore((state) => state.setTableCode);

  useEffect(() => {
    if (!initialOpen) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("pilih") === "meja") {
      url.searchParams.delete("pilih");
      window.history.replaceState({}, "", url.toString());
    }
  }, [initialOpen]);

  if (tables.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink-soft"
      >
        <span className="size-1.5 rounded-full bg-leaf" aria-hidden="true" />
        {tableCode ? `Meja ${tableCode}` : "Pilih meja"}
        <span className="text-muted">· ubah</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Pilih meja">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Tutup" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-full max-w-[30rem] rounded-3xl bg-white p-4 shadow-float">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-bold">Pilih nomor meja</h2>
                <p className="text-[11.5px] text-muted">Nomor meja tercetak di QR meja kamu.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Tutup">
                ✕
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2">
              {tables.map((table) => (
                <button
                  key={table.code}
                  type="button"
                  onClick={() => {
                    setTableCode(table.code);
                    setOpen(false);
                  }}
                  className={`grid h-12 place-items-center rounded-xl border text-[13px] font-bold transition-colors ${
                    tableCode === table.code
                      ? "border-clay bg-clay text-white"
                      : "border-line bg-cream text-ink hover:bg-paper"
                  }`}
                >
                  {table.code}
                </button>
              ))}
            </div>

            <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary mt-4 w-full">
              Selesai
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
