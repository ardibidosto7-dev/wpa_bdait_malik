import Link from "next/link";
import { redirect } from "next/navigation";
import { PosClient } from "@/components/kasir/pos-client";
import { KasirNav } from "@/components/kasir/kasir-nav";
import { LogoutButton } from "@/components/logout-button";
import { getSessionUser, hasRole } from "@/lib/auth";
import { getProducts, getTables } from "@/lib/catalog";
import { hasDatabase } from "@/lib/db";
import { numberSetting, getSettings } from "@/lib/settings";
import { getOpenShift } from "@/lib/shifts";

export const dynamic = "force-dynamic";

export const metadata = { title: "POS kasir" };

export default async function KasirPosPage() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk?next=/kasir/pos");
  if (!hasRole(user, ["kasir", "admin"])) redirect("/masuk");

  const [products, tables, shift, settings] = await Promise.all([
    getProducts({ limit: 300 }),
    getTables(),
    getOpenShift(user.id),
    getSettings(),
  ]);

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
        <div className="mt-3">
          <h1 className="text-[19px] font-bold tracking-tight">Transaksi langsung</h1>
          <p className="mb-2 mt-0.5 text-[11.5px] text-muted">
            Untuk pelanggan yang memesan di kasir. Pesanan langsung dibayar dan ditutup.
          </p>
          <PosClient
            products={products}
            tables={tables}
            shift={shift}
            taxPercent={numberSetting(settings, "tax_percent", 0)}
            servicePercent={numberSetting(settings, "service_percent", 0)}
            dbReady={hasDatabase()}
          />
        </div>
      </div>
    </div>
  );
}
