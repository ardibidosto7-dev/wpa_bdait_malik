import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-paper text-2xl" aria-hidden="true">
        🍵
      </span>
      <h1 className="mt-5 text-xl font-bold">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Mungkin menu sudah berganti atau tautannya salah ketik.
      </p>
      <div className="mt-6 flex gap-2">
        <Link href="/menu" className="btn btn-primary">
          Buka menu
        </Link>
        <Link href="/" className="btn btn-secondary">
          Beranda
        </Link>
      </div>
    </div>
  );
}
