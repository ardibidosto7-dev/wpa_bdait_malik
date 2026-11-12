"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { next?: string };

export function LoginForm({ next }: Props) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, pin }),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        data?: { role: "admin" | "kasir" | "publik" };
        error?: string;
      };

      if (!response.ok || !payload.ok || !payload.data) {
        setError(payload.error ?? "Gagal masuk. Periksa username dan PIN.");
        return;
      }

      const role = payload.data.role;
      const target = next ?? (role === "admin" ? "/admin" : "/kasir");
      router.push(target);
      router.refresh();
    } catch {
      setError("Tidak dapat menghubungi server. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <div>
        <label htmlFor="username" className="label">
          Username
        </label>
        <input
          id="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="field"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="admin atau kasir"
          required
        />
      </div>

      <div>
        <label htmlFor="pin" className="label">
          PIN
        </label>
        <input
          id="pin"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
          className="field tracking-[0.4em]"
          inputMode="numeric"
          autoComplete="current-password"
          placeholder="••••••"
          required
        />
        <p className="mt-1 text-[10.5px] text-muted">Sesi berakhir otomatis setelah 8 jam.</p>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={submitting} className="btn btn-primary w-full">
        {submitting ? "Memeriksa…" : "Masuk"}
      </button>

      <p className="text-center text-[10.5px] leading-relaxed text-muted">
        Akun staf hanya untuk kasir dan admin. Pelanggan tidak perlu masuk.
      </p>

      <div className="rounded-xl border border-line bg-white px-3 py-2 text-[10.5px] leading-relaxed text-muted">
        <p className="font-semibold text-ink-soft">Akun demo setelah seeding</p>
        <p className="mt-0.5">admin · PIN 246810 — akses dasbor</p>
        <p>kasir · PIN 112233 — akses antrean</p>
      </div>

      <Link href="/menu" className="block text-center text-[11.5px] font-semibold text-clay">
        Kembali ke menu pelanggan
      </Link>
    </form>
  );
}
