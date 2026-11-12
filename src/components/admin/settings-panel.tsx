"use client";

import { useState } from "react";
import { apiRequest } from "@/lib/client-api";

type Props = { initialSettings: Record<string, string>; dbReady: boolean };

type Field = {
  key: string;
  label: string;
  hint?: string;
  type?: "text" | "number" | "textarea" | "checkbox";
};

const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Identitas toko",
    fields: [
      { key: "store_name", label: "Nama toko" },
      { key: "tagline", label: "Tagline" },
      { key: "address", label: "Alamat" },
      { key: "phone", label: "Nomor telepon" },
      { key: "whatsapp", label: "WhatsApp (62…)" },
      { key: "open_hours", label: "Jam buka", hint: "Contoh: 08.00 - 22.00" },
      { key: "maps_url", label: "Tautan Google Maps" },
    ],
  },
  {
    title: "Pembayaran",
    fields: [
      { key: "payment_cash_enabled", label: "Aktifkan tunai", type: "checkbox" },
      { key: "payment_transfer_enabled", label: "Aktifkan transfer", type: "checkbox" },
      { key: "cash_note", label: "Catatan tunai", type: "textarea" },
      { key: "transfer_note", label: "Catatan transfer", type: "textarea" },
      { key: "bank_account", label: "Nomor rekening" },
      { key: "bank_holder", label: "Nama pemilik rekening" },
      { key: "order_expiry_minutes", label: "Batas bayar tunai (menit)", type: "number" },
    ],
  },
  {
    title: "Biaya & pajak",
    fields: [
      { key: "tax_percent", label: "Pajak (%)", type: "number" },
      { key: "service_percent", label: "Biaya layanan (%)", type: "number" },
      { key: "delivery_fee", label: "Ongkir (Rp)", type: "number" },
      { key: "delivery_max_km", label: "Radius antar (km)", type: "number" },
      { key: "min_order", label: "Minimum pesanan (Rp)", type: "number" },
      { key: "delivery_note", label: "Catatan pengantaran", type: "textarea" },
    ],
  },
  {
    title: "Loyalitas & struk",
    fields: [
      { key: "loyalty_rate", label: "Poin per Rp1.000", type: "number", hint: "1 berarti 1 poin tiap Rp1.000" },
      { key: "loyalty_min_spend", label: "Minimum belanja untuk poin (Rp)", type: "number" },
      { key: "receipt_footer", label: "Ucapan di struk", type: "textarea" },
    ],
  },
];

export function SettingsPanel({ initialSettings, dbReady }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ ...initialSettings });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await apiRequest<Record<string, string>>("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      setValues({ ...next });
      setNotice("Pengaturan disimpan. Halaman publik memakai nilai baru pada muat berikutnya.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan pengaturan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div>
        <h2 className="text-[15px] font-bold">Pengaturan toko</h2>
        <p className="text-[11px] text-muted">Berlaku untuk halaman pelanggan, struk, dan kasir.</p>
      </div>

      {!dbReady ? (
        <p className="rounded-xl border border-sand bg-peach px-3 py-2 text-[11.5px] text-ink-soft">
          Mode demo: perubahan pengaturan butuh konfigurasi database.
        </p>
      ) : null}
      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {GROUPS.map((group) => (
        <section key={group.title} className="card space-y-2.5 p-3.5">
          <h3 className="text-[13px] font-bold">{group.title}</h3>
          {group.fields.map((field) => (
            <div key={field.key}>
              {field.type === "checkbox" ? (
                <label className="flex items-center gap-2 text-[11.5px]">
                  <input
                    type="checkbox"
                    checked={values[field.key] === "1"}
                    onChange={(event) =>
                      setValues({ ...values, [field.key]: event.target.checked ? "1" : "0" })
                    }
                  />
                  {field.label}
                </label>
              ) : (
                <>
                  <label htmlFor={`set-${field.key}`} className="label">
                    {field.label}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      id={`set-${field.key}`}
                      value={values[field.key] ?? ""}
                      onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                      rows={2}
                      maxLength={500}
                      className="field resize-none"
                    />
                  ) : (
                    <input
                      id={`set-${field.key}`}
                      type={field.type === "number" ? "number" : "text"}
                      value={values[field.key] ?? ""}
                      onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                      className="field"
                      maxLength={500}
                    />
                  )}
                  {field.hint ? <p className="mt-1 text-[10px] text-muted">{field.hint}</p> : null}
                </>
              )}
            </div>
          ))}
        </section>
      ))}

      <button type="submit" disabled={busy || !dbReady} className="btn btn-primary w-full">
        {busy ? "Menyimpan…" : "Simpan pengaturan"}
      </button>
    </form>
  );
}
