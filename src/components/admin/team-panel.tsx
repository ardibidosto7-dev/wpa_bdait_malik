"use client";

import { useState } from "react";
import type { StaffUser } from "@/lib/types";
import type { Role } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";

type Props = { initialUsers: StaffUser[]; currentUserId: number; dbReady: boolean };

type Draft = {
  id?: number;
  name: string;
  username: string;
  role: Role;
  phone: string;
  pin: string;
  active: boolean;
};

const EMPTY: Draft = { name: "", username: "", role: "kasir", phone: "", pin: "", active: true };

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", kasir: "Kasir", publik: "Publik" };

export function TeamPanel({ initialUsers, currentUserId, dbReady }: Props) {
  const [users, setUsers] = useState(initialUsers);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function reload() {
    setUsers(await apiRequest<StaffUser[]>("/api/admin/users"));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(draft.id ? `/api/admin/users/${draft.id}` : "/api/admin/users", {
        method: draft.id ? "PATCH" : "POST",
        body: JSON.stringify({
          name: draft.name,
          username: draft.username,
          role: draft.role,
          phone: draft.phone,
          pin: draft.pin || undefined,
          active: draft.active,
        }),
      });
      setNotice(draft.id ? "Pengguna diperbarui." : "Pengguna ditambahkan.");
      setDraft(null);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan pengguna.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(user: StaffUser) {
    if (!window.confirm(`Nonaktifkan ${user.name}?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/users/${user.id}`, { method: "DELETE" });
      setNotice("Pengguna dinonaktifkan.");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menonaktifkan pengguna.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-bold">Tim &amp; akses</h2>
          <p className="text-[11px] text-muted">{users.filter((user) => user.active).length} akun aktif</p>
        </div>
        <button
          type="button"
          onClick={() => setDraft({ ...EMPTY })}
          disabled={!dbReady}
          className="btn btn-primary min-h-9 px-3 text-[12px]"
        >
          + Akun
        </button>
      </div>

      {error ? <p className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">{error}</p> : null}
      {notice ? <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p> : null}

      {draft ? (
        <form onSubmit={save} className="card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">{draft.id ? "Edit pengguna" : "Pengguna baru"}</h3>
            <button type="button" onClick={() => setDraft(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2">
              <span className="label">Nama lengkap</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className="field"
                required
                maxLength={80}
              />
            </label>
            <label>
              <span className="label">Username</span>
              <input
                value={draft.username}
                onChange={(event) => setDraft({ ...draft, username: event.target.value.toLowerCase() })}
                className="field"
                required={!draft.id}
                disabled={Boolean(draft.id)}
                maxLength={40}
              />
            </label>
            <label>
              <span className="label">Peran</span>
              <select
                value={draft.role}
                onChange={(event) => setDraft({ ...draft, role: event.target.value as Role })}
                className="field"
              >
                <option value="kasir">Kasir</option>
                <option value="admin">Admin</option>
                <option value="publik">Publik</option>
              </select>
            </label>
            <label>
              <span className="label">Nomor HP</span>
              <input
                value={draft.phone}
                onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                className="field"
                maxLength={24}
              />
            </label>
            <label>
              <span className="label">{draft.id ? "PIN baru (kosongkan bila tetap)" : "PIN 6-12 angka"}</span>
              <input
                type="password"
                inputMode="numeric"
                value={draft.pin}
                onChange={(event) => setDraft({ ...draft, pin: event.target.value.replace(/\D/g, "") })}
                className="field"
                required={!draft.id}
                maxLength={12}
                autoComplete="new-password"
              />
            </label>
            <label className="col-span-2 flex items-center gap-1.5 text-[11.5px]">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
              />
              Akun aktif
            </label>
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Menyimpan…" : "Simpan pengguna"}
          </button>
        </form>
      ) : null}

      <ul className="space-y-2">
        {users.map((user) => (
          <li key={user.id} className={`card p-3 ${user.active ? "" : "opacity-60"}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[12.5px] font-semibold">{user.name}</p>
                  <span className="rounded-full bg-paper px-1.5 py-0.5 text-[9px] font-semibold text-muted">
                    {ROLE_LABEL[user.role]}
                  </span>
                  {user.id === currentUserId ? (
                    <span className="rounded-full bg-leaf-soft px-1.5 py-0.5 text-[9px] font-semibold text-leaf">
                      kamu
                    </span>
                  ) : null}
                </div>
                <p className="text-[10.5px] text-muted">
                  @{user.username}
                  {user.phone ? ` · ${user.phone}` : ""}
                  {user.active ? "" : " · nonaktif"}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      id: user.id,
                      name: user.name,
                      username: user.username,
                      role: user.role,
                      phone: user.phone ?? "",
                      pin: "",
                      active: user.active,
                    })
                  }
                  className="text-[10.5px] font-semibold text-clay"
                >
                  Edit
                </button>
                {user.active && user.id !== currentUserId ? (
                  <button type="button" onClick={() => void deactivate(user)} disabled={busy} className="text-[10.5px] text-muted">
                    Nonaktifkan
                  </button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
