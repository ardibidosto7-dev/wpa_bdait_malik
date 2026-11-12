import Link from "next/link";

export const metadata = { title: "Sedang offline" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-paper text-2xl" aria-hidden="true">
        📶
      </span>
      <h1 className="mt-5 text-xl font-bold">Sinyal sedang putus</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Menu terakhir yang kamu buka tetap bisa dilihat. Pesanan baru bisa dikirim setelah internet
        tersambung kembali.
      </p>
      <Link href="/menu" className="btn btn-primary mt-6 px-6">
        Buka menu tersimpan
      </Link>
    </div>
  );
}
