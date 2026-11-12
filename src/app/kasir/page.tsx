import Link from "next/link";
import { redirect } from "next/navigation";
import { KasirBoard } from "@/components/kasir-board";
import { KasirNav } from "@/components/kasir/kasir-nav";
import { LogoutButton } from "@/components/logout-button";
import { getSessionUser, hasRole } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { getDashboardSummary, listOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata = { title: "Antrean kasir" };

export default async function KasirPage() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk?next=/kasir");
  if (!hasRole(user, ["kasir", "admin"])) redirect("/masuk");

  const [orders, summary] = await Promise.all([listOrders(50), getDashboardSummary()]);

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line-soft bg-cream/95 backdrop-blur">
        <div className="app-shell flex h-14 items-center justify-between px-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-clay">Kasir</p>
            <p className="text-[13px] font-bold leading-tight">{user.name}</p>
          </div>
          <div className="flex items-center gap-1.5">
            {user.role === "admin" ? (
              <Link
                href="/admin"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft"
              >
                Dasbor
              </Link>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="app-shell px-4 pb-10 pt-3">
        <KasirNav />
        <h1 className="mt-3 text-[19px] font-bold tracking-tight">Antrean pesanan</h1>
        <p className="mb-3 mt-0.5 text-[11.5px] text-muted">
          Konfirmasi pembayaran dulu, lalu ubah status pesanan.
        </p>
        <KasirBoard initialOrders={orders} initialSummary={summary} dbReady={hasDatabase()} />
      </div>
    </div>
  );
}
