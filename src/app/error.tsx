"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-clay-soft text-2xl" aria-hidden="true">
        ⚠️
      </span>
      <h1 className="mt-5 text-xl font-bold">Ada yang tidak beres</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Coba muat ulang halaman. Bila masih gagal, hubungi kasir lewat WhatsApp.
      </p>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          Coba lagi
        </button>
        <Link href="/" className="btn btn-secondary">
          Beranda
        </Link>
      </div>
    </div>
  );
}
